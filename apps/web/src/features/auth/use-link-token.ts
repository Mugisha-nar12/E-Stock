import { useLocation } from 'react-router';

/** Reads the secret from a link in an email, which ends in `#token=…`. */
export function useLinkToken(): string | null {
  const { hash } = useLocation();
  return new URLSearchParams(hash.slice(1)).get('token');
}
