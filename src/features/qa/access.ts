/** Read-only fixtures are never an authenticated route or production feature. */
export function qaPreviewEnabled(environment: string | undefined, configured: boolean) {
 return environment === "development" && !configured;
}
