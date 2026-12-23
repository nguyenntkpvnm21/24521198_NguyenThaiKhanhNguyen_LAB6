export function redacted(text: string): string {
  let result = text
  for (const [name, value] of Object.entries(process.env)) if (/KEY|SECRET|TOKEN|PASSWORD/.test(name) && value && value.length >= 8) result = result.split(value).join('[REDACTED]')
  return result.replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[REDACTED_TOKEN]').replace(/([?&](?:key|token|access_token|signature)=)[^\s&"']+/gi, '$1[REDACTED]').replace(/https:\/\/res\.cloudinary\.com\/[^/\s]+/g, 'https://res.cloudinary.com/[cloud-redacted]').replace(/\/app\/[a-z0-9]{12,}/gi, '/app/[public-key-redacted]')
}
