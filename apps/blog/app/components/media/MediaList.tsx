"use client";

import type { SanityDocument } from "@sanity/client";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import { getImage } from "~/api/image";

const INFINITE_SCROLL_LIMIT = 10;
const FROM_YEAR = 2022;

function HeartIcon({
	filled = false,
	className,
}: {
	filled?: boolean;
	className?: string;
}) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			viewBox="0 0 24 24"
			fill={filled ? "currentColor" : "none"}
			stroke="currentColor"
			strokeWidth="1.75"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path d="M12 20.4 4.7 13.3a4.6 4.6 0 0 1 0-6.6 4.6 4.6 0 0 1 6.6 0L12 7.4l.7-.7a4.6 4.6 0 0 1 6.6 0 4.6 4.6 0 0 1 0 6.6Z" />
		</svg>
	);
}

// ł/Ł is not a decomposable character, so fold it before stripping other marks.
function normalizeSearch(value: string): string {
	return value
		.toLocaleLowerCase("pl")
		.replace(/ł/g, "l")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
}

function readYear(item: SanityDocument): number {
	return new Date(item.statisticsDate).getFullYear();
}

function searchText(item: SanityDocument): string {
	const year = readYear(item);
	return normalizeSearch(
		[
			item.title,
			item.creator,
			item.genre,
			Number.isFinite(year) ? String(year) : "",
			item.rate ?? "",
			item.favorite ? "favorite" : "",
		].join(" "),
	);
}

function matchesQuery(item: SanityDocument, query: string): boolean {
	const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
	if (terms.length === 0) {
		return true;
	}
	const haystack = searchText(item);
	return terms.every((term) => haystack.includes(term));
}

function matchesGenre(item: SanityDocument, genre: string): boolean {
	return normalizeSearch(item.genre ?? "")
		.split(",")
		.some((value) => value.trim() === normalizeSearch(genre));
}

// Whitespace is ignored so "J.R.R. Tolkien" also finds "J. R. R. Tolkien".
function matchesCreator(item: SanityDocument, creator: string): boolean {
	const fold = (value: string) => normalizeSearch(value).replace(/\s+/g, "");
	return fold(item.creator ?? "").includes(fold(creator));
}

function matchesYear(item: SanityDocument, year: string): boolean {
	if (year === "") {
		return true;
	}
	const itemYear = readYear(item);
	if (year.toLowerCase().includes("before")) {
		return itemYear < FROM_YEAR;
	}
	return itemYear === Number(year);
}

function matchesRating(item: SanityDocument, rating: string): boolean {
	if (rating === "") {
		return true;
	}
	return Math.floor(item.rate) === Number(rating);
}

function matchesFavorite(
	item: SanityDocument,
	favoritesOnly: boolean,
): boolean {
	if (!favoritesOnly) {
		return true;
	}
	return Boolean(item.favorite);
}

const COUNT_ICONS: Record<string, string[]> = {
	books: [
		"M4 19.5A2.5 2.5 0 0 1 6.5 17H20",
		"M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z",
	],
	games: [
		"M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6z",
		"M6 12h4M8 10v4M15 13h.01M18 11h.01",
	],
};

const KINDS = [
	{
		value: "movie",
		label: "movies",
		icon: [
			"M4 3h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
			"M7 3v18M17 3v18M2 12h20M2 7.5h5M2 16.5h5M17 7.5h5M17 16.5h5",
		],
	},
	{
		value: "series",
		label: "series",
		icon: [
			"M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z",
			"M17 2l-5 5-5-5",
		],
	},
];

function LineIcon({
	paths,
	className,
}: {
	paths: string[];
	className: string;
}) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			{paths.map((path) => (
				<path key={path} d={path} />
			))}
		</svg>
	);
}

function SearchTerms({
	text,
	onSelect,
}: {
	text?: string;
	onSelect: (term: string) => void;
}) {
	return text?.split(",").map((part, index) => {
		const term = part.trim();
		return (
			<Fragment key={term}>
				{index > 0 && ", "}
				<button
					type="button"
					onClick={() => onSelect(term)}
					className="cursor-pointer hover:underline"
				>
					{term}
				</button>
			</Fragment>
		);
	});
}

export const MediaList = ({
	data,
	type,
}: {
	data: SanityDocument[];
	type: string;
}) => {
	const [query, setQuery] = useState("");
	// A clicked genre or creator is matched against that field only, so "war" does not match "Edward".
	const [matcher, setMatcher] = useState(() => matchesQuery);
	const [year, setYear] = useState("");
	const [rating, setRating] = useState("");
	const [favoritesOnly, setFavoritesOnly] = useState(false);
	const [kind, setKind] = useState("");
	const [visibleCount, setVisibleCount] = useState(INFINITE_SCROLL_LIMIT);

	const filteredData = useMemo(
		() =>
			data.filter(
				(item) =>
					matcher(item, query) &&
					matchesYear(item, year) &&
					matchesRating(item, rating) &&
					matchesFavorite(item, favoritesOnly) &&
					(kind === "" || item.kind === kind),
			),
		[data, favoritesOnly, kind, matcher, query, rating, year],
	);

	const items = filteredData.slice(0, visibleCount);

	const resetWindow = () => {
		setVisibleCount(INFINITE_SCROLL_LIMIT);
	};

	const searchFor = (phrase: string, matches: typeof matchesQuery) => {
		setQuery(phrase);
		setMatcher(() => matches);
		resetWindow();
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	const getNextElements = () => {
		setVisibleCount((count) => count + INFINITE_SCROLL_LIMIT);
	};

	const generateYearOptions = () => {
		const currentYear = new Date().getFullYear();
		const years = ["Before"];
		for (let i = FROM_YEAR; i <= currentYear; i++) {
			years.push(String(i));
		}
		return years.reverse();
	};

	return (
		<InfiniteScroll
			hasMore={items.length < filteredData.length}
			dataLength={items.length}
			next={getNextElements}
			loader={<h4 className="text-center font-gothic">loading...</h4>}
		>
			<div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
				<div className="relative w-full sm:max-w-xs">
					<input
						type="search"
						value={query}
						onChange={(event) => {
							setQuery(event.target.value);
							setMatcher(() => matchesQuery);
							resetWindow();
						}}
						placeholder="search"
						aria-label={`Search ${type}`}
						autoComplete="off"
						spellCheck={false}
						className="w-full border-b border-zinc-700 bg-transparent py-1 pr-7 pl-1 font-montserrat text-base text-white outline-none placeholder:text-zinc-500 focus:border-white sm:text-sm [&::-webkit-search-cancel-button]:hidden"
					/>
					{query && (
						<button
							type="button"
							aria-label="Clear search"
							onClick={() => {
								setQuery("");
								setMatcher(() => matchesQuery);
								resetWindow();
							}}
							className="absolute inset-y-0 right-0 cursor-pointer px-1.5 text-white duration-300 hover:text-zinc-500"
						>
							<LineIcon paths={["M6 6l12 12M18 6 6 18"]} className="size-4" />
						</button>
					)}
				</div>
				<div className="flex items-center justify-between sm:justify-end sm:gap-4">
					<div className="flex space-x-1 sm:space-x-2">
						<select
							className="border-none bg-black text-white outline-none"
							value={year}
							onChange={(event) => {
								setYear(event.target.value);
								resetWindow();
							}}
						>
							<option value="">All years</option>
							{generateYearOptions().map((option) => (
								<option key={option} value={option}>
									{option}
								</option>
							))}
						</select>
						<select
							className="border-none bg-black text-white outline-none"
							value={rating}
							onChange={(event) => {
								setRating(event.target.value);
								resetWindow();
							}}
						>
							<option value="">All ratings</option>
							{[...Array(10)].map((_, i) => (
								<option key={i + 1} value={i + 1}>
									{i + 1}
								</option>
							))}
						</select>
						<button
							type="button"
							aria-pressed={favoritesOnly}
							aria-label="Show favorites only"
							onClick={() => {
								setFavoritesOnly((value) => !value);
								resetWindow();
							}}
							className={`inline-flex cursor-pointer items-center justify-center border-none bg-black px-1 text-white outline-none duration-300 ${favoritesOnly ? "opacity-100" : "opacity-70 hover:opacity-100"}`}
						>
							<HeartIcon filled={favoritesOnly} className="size-4" />
						</button>
						{type === "movies" &&
							KINDS.map(({ value, label, icon }) => (
								<button
									key={value}
									type="button"
									aria-pressed={kind === value}
									aria-label={`Show ${label} only`}
									onClick={() => {
										setKind(kind === value ? "" : value);
										resetWindow();
									}}
									className={`inline-flex cursor-pointer items-center justify-center rounded-sm px-1 outline-none duration-300 ${kind === value ? "bg-white text-black" : "text-white opacity-70 hover:opacity-100"}`}
								>
									<LineIcon paths={icon} className="size-4" />
								</button>
							))}
					</div>
					<span
						className="mr-2 flex items-center gap-1 font-montserrat text-sm sm:mr-0"
						aria-label={`${filteredData.length} ${type}`}
					>
						{type !== "movies" && (
							<LineIcon paths={COUNT_ICONS[type]} className="size-3.5" />
						)}
						{filteredData.length}
					</span>
				</div>
			</div>
			<div className="flex flex-col">
				{items.map((item) => (
					<div
						key={item._id}
						className="mb-2 flex justify-between rounded-sm bg-zinc-950 grayscale duration-500 hover:bg-zinc-900 hover:grayscale-0"
					>
						<div className="flex flex-col justify-between p-2">
							<span className="cursor-pointer text-left font-bold font-montserrat text-md text-white hover:underline lg:text-xl">
								<Link href={item.url} target="_blank">
									{item.title}
								</Link>
							</span>
							<span className="text-left text-xs italic">
								<SearchTerms
									text={item.creator}
									onSelect={(creator) => searchFor(creator, matchesCreator)}
								/>
							</span>
							<div className="flex justify-start text-xs lg:text-sm">
								<span className="mr-4 font-bold text-white">{`${item.rate}/10`}</span>
								<span className="mr-4 text-white">
									#
									<SearchTerms
										text={item.genre}
										onSelect={(genre) => searchFor(genre, matchesGenre)}
									/>
								</span>
								{KINDS.filter(({ value }) => value === item.kind).map(
									({ value, icon }) => (
										<span
											key={value}
											title={value}
											className="inline-flex items-center text-white"
										>
											<LineIcon paths={icon} className="size-3.5" />
										</span>
									),
								)}
								{item.favorite && (
									<span className="ml-4 inline-flex items-center text-white duration-500 hover:scale-150">
										<HeartIcon className="size-3.5" />
									</span>
								)}
							</div>
						</div>
						{item.poster && (
							<img
								className="h-[90px] w-[60px] rounded-l-sm"
								alt="media poster"
								// 3x the 60x90 CSS box, so covers stay sharp on high-DPI screens
								src={getImage(item?.poster)
									.width(180)
									.height(270)
									.fit("scale")
									.quality(80)
									.url()}
							/>
						)}
					</div>
				))}
			</div>
		</InfiniteScroll>
	);
};
