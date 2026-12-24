import * as Sentry from "@sentry/node";

// Ensure to call this before requiring any other modules!
Sentry.init({
  sendDefaultPii: false,
  tracesSampleRate: 0,
  enableLogs: true,
  integrations: [Sentry.pinoIntegration()],
});

import { App } from "@tinyhttp/app";
import sirv from "sirv";
import { redirect } from "./lib/http";
import {
  isBot,
  logRequests,
  noMatchHandler,
  onError,
  page,
  type Request,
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

const app = new App<Request>({
  onError,
  noMatchHandler,
  settings: { enableReqRoute: true },
});

const distMiddleware = sirv("dist");
const staticMiddleware = sirv("static");
app.use("dist/", distMiddleware);
app.use("static/", staticMiddleware);
app.use(isBot);
app.use(logRequests);

app.get("/", page(HomePage, homeLoader));
app.get("/votes", page(SearchPage, searchLoader));
app.get("/votes/:id", page(VotePage, voteLoader));
app.get(
  "/votes/:id/amendments",
  page(AmendmentVotesPage, amendmentVotesLoader),
);
app.get("/votes/:id/sharepic", page(VoteSharepicPage, voteSharepicLoader));
app.get("/members/:id", page(MemberPage, memberLoader));
app.get(
  "/members/:id/sharepic",
  page(MemberSharepicPage, memberSharepicLoader),
);
app.get(["/developers", "/developers/*"], page(DevelopersPage));
app.get("/imprint", page(ImprintPage));
app.get("/data", page(OpenDataPage));
app.get("/about", page(AboutPage, aboutLoader));

// Redirect vote shortlinks (e.g. howtheyvote.eu/162190)
const voteIdRegex = /^[0-9]{6}$/;
app.get("/:id", (request, _response, next) => {
  const voteId = request.params.id;

  if (!voteIdRegex.test(voteId)) {
    return next?.();
  }

  redirect(`/votes/${voteId}`);
});

app.listen(8000, () => {}, "::");
