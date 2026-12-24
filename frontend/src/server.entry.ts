import * as Sentry from "@sentry/node";

// Ensure to call this before requiring any other modules!
Sentry.init({
  sendDefaultPii: false,
  tracesSampleRate: 0,
  enableLogs: true,
  integrations: [Sentry.pinoIntegration()],
});

import express from "express";
import sirv from "sirv";
import { redirect } from "./lib/http";
import {
  get,
  isBot,
  logRequests,
  noMatchHandler,
  onError,
  page,
} from "./lib/server";
import { AboutPage, loader as aboutLoader } from "./pages/AboutPage";
import {
  AmendmentVotesPage,
  loader as amendmentVotesLoader,
} from "./pages/AmendmentVotesPage";
import { DevelopersPage } from "./pages/DevelopersPage";
import { HomePage, loader as homeLoader } from "./pages/HomePage";
import { ImprintPage } from "./pages/ImprintPage";
import { MemberPage, loader as memberLoader } from "./pages/MemberPage";
import {
  MemberSharepicPage,
  loader as memberSharepicLoader,
} from "./pages/MemberSharepicPage";
import { OpenDataPage } from "./pages/OpenDataPage";
import { SearchPage, loader as searchLoader } from "./pages/SearchPage";
import { VotePage, loader as voteLoader } from "./pages/VotePage";
import {
  VoteSharepicPage,
  loader as voteSharepicLoader,
} from "./pages/VoteSharepicPage";

const app = express();

const distMiddleware = sirv("dist");
const staticMiddleware = sirv("static");
app.use("/dist", distMiddleware);
app.use("/static", staticMiddleware);
app.use(isBot);
app.use(logRequests);

get(app, "/", page(HomePage, homeLoader));
get(app, "/votes", page(SearchPage, searchLoader));
get(app, "/votes/:id", page(VotePage, voteLoader));
get(
  app,
  "/votes/:id/amendments",
  page(AmendmentVotesPage, amendmentVotesLoader),
);
get(app, "/votes/:id/sharepic", page(VoteSharepicPage, voteSharepicLoader));
get(app, "/members/:id", page(MemberPage, memberLoader));
get(
  app,
  "/members/:id/sharepic",
  page(MemberSharepicPage, memberSharepicLoader),
);
get(app, "/developers{/*splat}", page(DevelopersPage));
get(app, "/imprint", page(ImprintPage));
get(app, "/data", page(OpenDataPage));
get(app, "/about", page(AboutPage, aboutLoader));

// Redirect vote shortlinks (e.g. howtheyvote.eu/162190)
const voteIdRegex = /^[0-9]{6}$/;
get(app, "/:id", (request, _response, next) => {
  const voteId = request.params.id;

  if (!voteIdRegex.test(voteId)) {
    return next();
  }

  redirect(`/votes/${voteId}`);
});

app.use(noMatchHandler);
app.use(onError);

app.listen(8000, "::");
