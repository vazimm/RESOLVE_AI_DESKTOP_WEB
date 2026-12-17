export const MAX_DOMAIN_ID = 2_147_483_647;

export function isDomainId(value: number): boolean {
  return Number.isInteger(value) && value > 0 && value <= MAX_DOMAIN_ID;
}
