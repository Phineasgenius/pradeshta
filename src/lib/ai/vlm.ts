import type { QuickSendResponse } from '@/types';

/**
 * Call the hosted VLM API with an image URL.
 * ONE call does everything: validation, categorization, severity, description.
 */
export async function analyzeImage(photoUrl: string): Promise<QuickSendResponse> {
  // TODO: Replace with actual VLM API call
  // The VLM should analyze the civic issue photo and return structured data.
  // Use process.env.VLM_API_KEY for authentication.

  const _apiKey = process.env.VLM_API_KEY;
  const _url = photoUrl;

  // Mock response for development
  return {
    is_valid: true,
    confidence: 0.85,
    category: 'pothole',
    severity: 3,
    description:
      'A medium-sized pothole detected on the road surface. Approximate diameter: 30cm.',
  };
}
