import * as crypto from "crypto"

/**
 * A helper function that returns a unique alphanumeric identifier called a nonce.
 *
 * @remarks This function is primarily used to help enforce content security
 * policies for resources/scripts being executed in a webview context, so the
 * value must be unpredictable.
 *
 * @returns A nonce
 */
export function getNonce() {
	return crypto.randomBytes(24).toString("base64url")
}
