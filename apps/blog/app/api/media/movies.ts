import type { SanityDocument } from "@sanity/client";
import { client } from "../client";

const QUERY = `*[_type == "movies"] | order(statisticsDate desc) {..., "creator": director, "kind": select(string::startsWith(url, "https://www.filmweb.pl/serial/") => "series", "movie")}`;

export async function getMovies() {
	return await client.fetch<SanityDocument[]>(QUERY);
}
