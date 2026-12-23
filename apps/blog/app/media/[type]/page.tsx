import type { SanityDocument } from "@sanity/client";
import { notFound } from "next/navigation";
import { getBooks } from "~/api/media/books";
import { getGames } from "~/api/media/games";
import { getMovies } from "~/api/media/movies";
import { Categories } from "~/components/media/Categories";
import { MediaList } from "~/components/media/MediaList";
import { Header } from "~/ui/Header";
import { NothingToShow } from "~/ui/NothingToShow";

async function getMediaData(type: string): Promise<SanityDocument[] | null> {
	switch (type.toLowerCase()) {
		case "books":
			return getBooks();
		case "movies":
			return getMovies();
		case "games":
			return getGames();
		default:
			return null;
	}
}

export default async function MediaPage({
	params,
}: {
	params: Promise<{ type: string }>;
}) {
	const { type } = await params;
	const data = await getMediaData(type);

	if (!data) {
		notFound();
	}

	const normalizedType = type.toLowerCase();

	const getContentByType = () => {
		if (data.length === 0) {
			return <NothingToShow />;
		}
		return <MediaList key={normalizedType} data={data} type={normalizedType} />;
	};

	return (
		<div>
			<Header title={normalizedType} />
			<Categories type={normalizedType} />
			{getContentByType()}
		</div>
	);
}
