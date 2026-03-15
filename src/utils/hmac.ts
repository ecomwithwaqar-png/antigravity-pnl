import crypto from 'crypto';

/**
 * Verifies the HMAC signature sent by Shopify via OAuth callbacks or webhooks
 * 
 * @param query The parsed query object (from Next.js request) or raw query string
 * @param apiSecret Your Shopify App Client Secret
 * @returns boolean indicating if the signature is valid
 */
export function verifyShopifyHmac(query: Record<string, string | string[]>, apiSecret: string): boolean {
  // Extract hmac from query
  const { hmac, ...restParams } = query;
  
  if (!hmac || typeof hmac !== 'string') {
    return false;
  }

  // Create query string without the hmac parameter, sorted alphabetically
  const message = Object.keys(restParams)
    .sort()
    .map(key => {
        const val = restParams[key];
        const stringVal = Array.isArray(val) ? val.join(',') : val;
        return `${key}=${stringVal}`;
    })
    .join('&');

  // Calculate HMAC using SHA256
  const generatedHmac = crypto
    .createHmac('sha256', apiSecret)
    .update(message)
    .digest('hex');

  // Use timingSafeEqual to prevent timing attacks
  try {
    return crypto.timingSafeEqual(
      Buffer.from(generatedHmac, 'utf8'),
      Buffer.from(hmac, 'utf8')
    );
  } catch (e) {
    return generatedHmac === hmac;
  }
}

/**
 * Verifies a Shopify webhook request
 * 
 * @param rawBody The raw, unparsed request body string/buffer
 * @param hmacHeader The X-Shopify-Hmac-Sha256 header value
 * @param apiSecret Your Shopify App Client Secret
 * @returns boolean indicating if the signature is valid
 */
export function verifyWebhook(rawBody: string | Buffer, hmacHeader: string, apiSecret: string): boolean {
  if (!hmacHeader) return false;
  
  const generatedHash = crypto
    .createHmac('sha256', apiSecret)
    .update(rawBody, 'utf8')
    .digest('base64');
    
  try {
    return crypto.timingSafeEqual(
      Buffer.from(generatedHash, 'utf8'),
      Buffer.from(hmacHeader, 'utf8')
    );
  } catch (e) {
    return generatedHash === hmacHeader;
  }
}
