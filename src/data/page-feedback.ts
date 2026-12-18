// Google Form that collects page feedback. The page URL is prefilled so each
// response says which page it is about.
const formUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSe-iZArE5eDXG0rbFRAbMhh_p3vTDL37y5Y9Tw30aFdOzMBKA/viewform';
const pageUrlField = 'entry.1495144884';
const helpfulnessField = 'entry.323267374';

export type FeedbackHelpfulness = 'Yes' | 'No';

export const pageFeedbackUrl = (pageUrl: string, helpfulness?: FeedbackHelpfulness): string => {
  const url = new URL(formUrl);
  url.searchParams.set('usp', 'pp_url');
  url.searchParams.set(pageUrlField, pageUrl);
  if (helpfulness) url.searchParams.set(helpfulnessField, helpfulness);
  return url.toString();
};

/** The public URL that feedback for a page refers to: always on the production host. */
export const feedbackPageUrlFor = (path: string): string => new URL(path, 'https://xenproject.org').toString();
