"use client";

import Link from "next/link";
import type { SanityDocument } from "@sanity/client";
import { useMemo, useState } from "react";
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

function bookSearchText(item: SanityDocument): string {
	const year = readYear(item);
	return normalizeSearch(
		[
			item.title,
			item.author,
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
	const haystack = bookSearchText(item);
	return terms.every((term) => haystack.includes(term));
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

function matchesFavorite(item: SanityDocument, favoritesOnly: boolean): boolean {
	if (!favoritesOnly) {
		return true;
	}
	return Boolean(item.favorite);
}

export const Books = ({ data }: { data: SanityDocument[] }) => {
	const [query, setQuery] = useState("");
	const [year, setYear] = useState("");
	const [rating, setRating] = useState("");
	const [favoritesOnly, setFavoritesOnly] = useState(false);
	const [visibleCount, setVisibleCount] = useState(INFINITE_SCROLL_LIMIT);

	const filteredData = useMemo(
		() =>
			data.filter(
				(item) =>
					matchesQuery(item, query) &&
					matchesYear(item, year) &&
					matchesRating(item, rating) &&
					matchesFavorite(item, favoritesOnly),
			),
		[data, favoritesOnly, query, rating, year],
	);

	const items = filteredData.slice(0, visibleCount);

	const resetWindow = () => {
		setVisibleCount(INFINITE_SCROLL_LIMIT);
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
				<input
					type="search"
					value={query}
					onChange={(event) => {
						setQuery(event.target.value);
						resetWindow();
					}}
					placeholder="search"
					aria-label="Search books"
					autoComplete="off"
					spellCheck={false}
					className="w-full border-b border-zinc-700 bg-transparent px-1 py-1 font-montserrat text-base text-white outline-none placeholder:text-zinc-500 focus:border-white sm:max-w-xs sm:text-sm [&::-webkit-search-cancel-button]:invert"
				/>
				<div className="flex items-center justify-between sm:justify-end sm:gap-4">
					<div className="flex space-x-2">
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
					</div>
					<span
						className="mr-2 flex items-center gap-1 font-montserrat text-sm sm:mr-0"
						aria-label={`${filteredData.length} books`}
					>
						<svg
							aria-hidden="true"
							className="size-3.5"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
							<path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
						</svg>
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
							<span className="text-left text-xs italic">{item.author}</span>
							<div className="flex justify-start text-xs lg:text-sm">
								<span className="mr-4 font-bold text-white">{`${item.rate}/10`}</span>
								<span className="mr-4 cursor-pointer text-white hover:underline">
									#{item.genre}
								</span>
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
