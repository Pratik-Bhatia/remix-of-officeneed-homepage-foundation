<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Google Analytics uses the public connector measurement ID in a root-mounted browser tracker; initialize once and send pathname-only page views on navigation to avoid query-string data exposure and duplicate initial events.
- Fragrance PDP information uses the shared pure DOM/Markdown resolver for per-field source precedence and description extraction, and always renders the four core sections; this prevents source-format and navigation-dependent missing accordions.
- Review-photo queries use a local typed migration contract until generated database types include the photo table; this keeps pending-schema code type-safe without editing generated types or implying database deployment.
- Quote/Buy Now artwork bucket is private; share it only via signQuoteAsset signed links (src/lib/quote-assets.server.ts), because artwork is customer-confidential.
