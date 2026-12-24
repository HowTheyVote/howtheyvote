import type { Request } from "express";
import { getVote, type Vote } from "../api";
import App from "../components/App";
import VoteSharepic from "../components/VoteSharepic";
import type { Loader, Page } from "../lib/server";

export const loader: Loader<Vote, Request<{ id: string }>> = async (
  request,
) => {
  const { data } = await getVote({ path: { vote_id: request.params.id } });
  return data;
};

export const VoteSharepicPage: Page<Vote> = ({ data }) => {
  return (
    <App title={[data.display_title, "Share picture"]}>
      <VoteSharepic vote={data} />
    </App>
  );
};
