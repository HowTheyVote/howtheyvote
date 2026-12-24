import { performance } from "node:perf_hooks";

import * as Sentry from "@sentry/node";
import type {
  Request as BaseRequest,
  ErrorHandler,
  Handler,
  NextFunction,
  Response,
} from "@tinyhttp/app";

import { type FunctionComponent, h, type VNode } from "preact";
import render from "preact-render-to-string";
import { HTTPException, RedirectException } from "../lib/http";
import { ErrorPage } from "../pages/ErrorPage";
import { requestIsBot } from "./bots";
import { getLogger } from "./logging";
import { enrichRequest } from "./request";

const log = getLogger();

export interface Request extends BaseRequest {
  isBot: boolean;
  botName?: string;
}

export type Loader<Data> = (request: Request) => Promise<Data>;
export type Page<Data = undefined> = FunctionComponent<{
  request: Request;
  data: Data;
}>;

// This middleware adds a `isBot` property to request objects
export function isBot(
  request: Request,
  _response: Response,
  next?: NextFunction,
) {
  const { result, name } = requestIsBot(request);
  request.isBot = result;
  request.botName = name;
  next?.();
}

// This middleware emits structured log for every handled request
export function logRequests(
  request: Request,
  response: Response,
  next?: NextFunction,
) {
  const startTime = performance.now();

  response.on("finish", () => {
    const requestDuration = performance.now() - startTime;
    const route =
      request.route?.handler !== noMatchHandler ? request.route?.path : null;
    const enrichedData = enrichRequest(request);

    const attributes = {
      method: request.method,
      status: response.statusCode,
      route,
      path: request.path,
      query_string: new URL(request.url, "http://localhost").search.slice(1),
      is_bot: request.isBot,
      bot_name: request.botName,
      referrer_header: enrichedData.referrerHeader,
      referrer_url_param: enrichedData.referrerUrlParam,
      referrer: enrichedData.referrerHeader || enrichedData.referrerUrlParam,
      country: enrichedData.country,
      country_name: enrichedData.countryName,
      asn: enrichedData.asn,
      as_name: enrichedData.asName,
    };

    log.info({
      ...attributes,
      msg: "Handled request",
      request_duration: Math.round(requestDuration),
    });

    Sentry.metrics.count("requests_handled", 1, { attributes });
    Sentry.metrics.distribution("request_duration", requestDuration, {
      attributes,
      unit: "milliseconds",
    });
  });

  next?.();
}

// The default VNode<{}> type mismatches when calling something like
// renderVDom(h(MyPageComponent)) and I wasn't able to figure out why.
// biome-ignore lint/suspicious/noExplicitAny: See above
export const renderVDom = (vdom: VNode<any>) => {
  const doctype = "<!doctype html>\n";
  const html = render(vdom, null);
  return doctype + html;
};

type PageHandler = (request: Request, response: Response) => Promise<void>;

export function page<Data>(
  component: Page<Data>,
  loader: Loader<Data>,
): PageHandler;
export function page<Data extends undefined>(
  component: Page<Data>,
): PageHandler;
export function page<Data>(
  component: Page<Data>,
  loader?: Loader<Data>,
): PageHandler {
  return async (request, response) => {
    let data: Data | undefined;

    if (loader) {
      data = await loader(request);
    }

    const vdom = h(component, {
      // The overloads guarantee that `loader` can only be omitted if `Data` is the `undefined` type.
      // Not sure if there is a way to express this without a type assertion.
      data: data as Data,
      request,
    });

    response.send(renderVDom(vdom));
  };
}

export const onError: ErrorHandler = (error, _, response) => {
  if (error instanceof RedirectException) {
    return response
      .location(error.location)
      .status(error.code)
      .send(error.message);
  }

  if (error instanceof HTTPException) {
    response.status(error.code);
  } else {
    log.error(error);
    Sentry.captureException(error);
    response.status(500);
  }

  const vdom = h(ErrorPage, { error });
  response.send(renderVDom(vdom));
};

export const noMatchHandler: Handler = (_, response) => {
  const vdom = h(ErrorPage, { error: new HTTPException(404) });
  response.status(404);
  response.send(renderVDom(vdom));
};
