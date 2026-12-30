import type { GoogleBusinessProfileConfiguration } from "../models";

export function dataForSelectedLocation(
  data: GoogleBusinessProfileConfiguration | undefined,
  locationName: string,
): GoogleBusinessProfileConfiguration {
  if (!data || data.locationName === locationName) return { ...data };

  const {
    accountName: _accountName,
    locationName: _locationName,
    title: _title,
    mapsUri: _mapsUri,
    placeId: _placeId,
    locationMetadataCheckedAt: _locationMetadataCheckedAt,
    primaryCategory: _primaryCategory,
    additionalCategories: _additionalCategories,
    reviews: _reviews,
    reviewSummary: _reviewSummary,
    reviewsFetchedAt: _reviewsFetchedAt,
    reviewsUnavailableReason: _reviewsUnavailableReason,
    performance: _performance,
    performanceFetchedAt: _performanceFetchedAt,
    performanceUnavailableReason: _performanceUnavailableReason,
    lastPostAt: _lastPostAt,
    lastPostsFetchedAt: _lastPostsFetchedAt,
    lastPostsUnavailableReason: _lastPostsUnavailableReason,
    photoCount: _photoCount,
    ...settings
  } = data;

  return settings;
}
