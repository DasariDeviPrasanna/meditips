/**
 * The Firebase SDK is imported from Google's CDN as ES modules. Without
 * vendored type packages every one of those imports reports TS2307, so this
 * ambient shorthand declaration types them as `any` instead.
 */
declare module "https://www.gstatic.com/firebasejs/*";