import type { MetadataRoute } from "next";
import { source } from "@/lib/source";

const BASE_URL = "https://ownauth.tariqjandaly.com";

/** Every docs page, plus the registry mirror entries, for crawlers. */
export default function sitemap(): MetadataRoute.Sitemap {
	const pages = source.getPages().map((page) => ({
		url: `${BASE_URL}${page.url}`,
		lastModified: new Date(),
		changeFrequency: "weekly" as const,
		priority: page.url === "/docs" ? 1 : 0.7,
	}));

	return [
		{
			url: BASE_URL,
			lastModified: new Date(),
			changeFrequency: "weekly" as const,
			priority: 1,
		},
		...pages,
	];
}
