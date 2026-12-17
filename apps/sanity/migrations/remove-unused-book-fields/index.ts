import { at, defineMigration, unset } from "sanity/migrate";

// Fields removed from the `books` schema; drops the leftover values from existing documents.
export default defineMigration({
	title: "Remove unused book fields",
	documentTypes: ["books"],
	filter: "defined(pages) || defined(releaseDate) || defined(review)",
	migrate: {
		document() {
			return [
				at("pages", unset()),
				at("releaseDate", unset()),
				at("review", unset()),
			];
		},
	},
});
