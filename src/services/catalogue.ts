import "server-only";
import { showMockProducts } from "@/config/data-source";
import * as live from "./catalogue-live";
import { mockSource } from "./mock-catalogue";

export { CATALOGUE_TAG } from "./catalogue-live";
export type { ArtImage, ArtworkCard, ArtworkDetail, CategorySummary, CollectionSummary, GalleryImage } from "./catalogue-live";

/**
 * Everything the storefront reads about artworks comes through here. SHOW_MOCK_PRODUCTS picks the
 * source once, for the whole store. An empty or failing database never switches to sample pieces.
 */
type Source = Pick<typeof live, "getCategories" | "getCollections" | "getGalleryImages" | "getCounts" | "listArtworks" | "getFeaturedArtworks" | "getNewArtworks" | "getArtworksBy" | "getArtwork" | "getRelatedArtworks" | "getSitemapEntries">;
const source: Source = showMockProducts ? mockSource : live;

export const { getCategories, getCollections, getGalleryImages, getCounts, listArtworks, getFeaturedArtworks, getNewArtworks, getArtworksBy, getArtwork, getRelatedArtworks, getSitemapEntries } = source;
