import * as Sentry from "@sentry/node";
import type { Request } from "express";

import {
  getMember,
  getMemberVotes,
  type Member,
  type MemberVotesQueryResponse,
} from "../api";
import App from "../components/App";
import BaseLayout from "../components/BaseLayout";
import CopyrightLink from "../components/CopyrightLink";
import Footer from "../components/Footer";
import MemberHeader from "../components/MemberHeader";
import SearchForm from "../components/SearchForm";
import SearchResults from "../components/SearchResults";
import Stack from "../components/Stack";
import Wrapper from "../components/Wrapper";
import { PUBLIC_URL } from "../config";
import { getLogger } from "../lib/logging";
import { FACETS, SearchQuery, SORT_PARAMS } from "../lib/search";
import type { Loader, Page } from "../lib/server";

const log = getLogger();

type MemberPageData = {
  member: Member;
  votes: MemberVotesQueryResponse;
};

export const loader: Loader<MemberPageData, Request<{ id: string }>> = async (
  request,
) => {
  const searchQuery = SearchQuery.fromUrl(new URL(request.url, PUBLIC_URL));

  const [member, votes] = await Promise.all([
    getMember({
      path: {
        member_id: request.params.id,
      },
    }),
    getMemberVotes({
      path: {
        member_id: request.params.id,
      },
      query: {
        q: searchQuery.q,
        page: searchQuery.page,
        facets: [...FACETS],
        ...searchQuery.filters,
        ...SORT_PARAMS[searchQuery.sort],
      },
    }),
  ]);

  if (!request.isBot) {
    const { data } = member;
    const attributes = {
      member_id: data.id.toString(),
      member_name: data.full_name,
      member_country_code: data.country.code,
      member_country_label: data.country.label,
      member_group_code: data.group?.code,
      member_group_label: data.group?.label,
    };

    log.info({ msg: "Handling member request", ...attributes });
    Sentry.metrics.count("member_page_views", 1, { attributes });
  }

  return {
    member: member.data,
    votes: votes.data,
  };
};

export const MemberPage: Page<MemberPageData> = ({ data, request }) => {
  const url = new URL(request.url, PUBLIC_URL);
  const searchQuery = SearchQuery.fromUrl(url);

  const copyright = (
    <CopyrightLink
      content="MEP photo"
      sourceUrl="https://www.europarl.europa.eu/meps/en/directory"
      startYear={2019}
      endYear={new Date().getFullYear()}
    />
  );

  const footer = <Footer copyright={copyright} />;

  return (
    <App
      title={[
        `${data.member.full_name}`,
        "Member of the European Parliament",
        "Votes",
      ]}
      head={<MetaTags member={data.member} />}
    >
      <BaseLayout footer={footer}>
        <Stack>
          <MemberHeader
            member={data.member}
            size={searchQuery.page === 1 ? "lg" : undefined}
          />
          <div class="px">
            <Wrapper>
              <Stack space="xxs">
                <SearchForm action={searchQuery.base} value={searchQuery.q} />
                <SearchResults data={data.votes} url={url} thumb="position" />
              </Stack>
            </Wrapper>
          </div>
        </Stack>
      </BaseLayout>
    </App>
  );
};

function MetaTags({ member }: { member: Member }) {
  const title = `${member.full_name} ・ Member of the European Parliament`;
  const description = "Find out how they vote in the European Parliament.";

  return (
    <>
      <meta name="description" content={description} />
      <meta property="og:site_name" content="HowTheyVote.eu" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={member.sharepic_url} />
    </>
  );
}
