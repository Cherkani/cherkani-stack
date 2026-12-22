# Poster and image prompting

Use this reference when the user asks for a poster, gig cover, product thumbnail,
image prompt, or a visual variation. For UI implementation, use the design and
preview contracts as applicable. A generated illustration is not evidence of
working UI.

## Build the brief

1. Identify the destination, audience, aspect ratio and subject. Use the user's
   reference for the specific qualities they like, such as hierarchy or lighting.
2. Inspect relevant product screens or source when accuracy matters. Separate
   implemented features from planned ones. Use synthetic data and remove private
   names, credentials, URLs and unsupported metrics.
3. Choose one visual direction and a focal point. Define the palette from the
   product, exact headline, supporting labels, composition and lighting.
4. State constraints such as safe margins, readability at thumbnail size and
   elements to preserve. If the user wants a variation, change the requested
   elements and keep the accepted ones.
5. Generate with the available image tool when requested. Review spelling,
   hierarchy, cropping, accuracy and visual clutter. Revise specific issues.
   Save the selected original and a destination-sized export when files are needed.

## Prompt template

Create a [format and aspect ratio] [asset] for [audience and purpose].
Use [reference] for [specific qualities]. Show [one primary subject] and
[up to three supporting features]. Set the headline to “[exact text]”.
Use [palette], [typography], [composition] and [lighting]. Keep [invariants].
Avoid [unwanted elements, private data and unsupported claims].
Keep important content within [safe margins] and readable at thumbnail size.

## Example directions

- **Bold SaaS promotion:** Large condensed headline on the left, one realistic
  device with meaningful product UI on the right, up to three short feature
  labels. Deep charcoal, product-colored accents, restrained cinematic light.
  For LifeFlow, show an objective's goal sequence, weekly execution and progress
  analysis. Suggested headline “Plan your goals. Track your growth.”
- **Conversation-led promotion:** Use a large phone chat and a supporting
  dashboard to explain the workflow. For WeRespond, show a short fictional
  customer exchange, shared inbox and campaigns. Keep the headline short and
  use the product's green and teal palette. Avoid invented performance claims.
- **Minimal product cover:** Use one clear dashboard and a few spaced feature
  cards. Match the app's colors, use subtle shadows and generous negative space.
  Avoid decorative panels that compete with the product.

These are adaptable directions. Ask for a different style when the user's
references or audience call for one. Keep prior versions when iterating.

## Preferred portfolio styles

The user selected these four covers as style references. When asked for a
similar poster, start with the matching direction below. Preserve each app's
identity and use only the details relevant to the new brief. A request for a
different style takes precedence.

| Project | Visual direction | Composition and features |
|---|---|---|
| FluentFlow | Warm ivory, peach and coral, muted sage, soft daylight, elegant serif wordmark, subtle dimensional cards | Central language-coach interface surrounded by spaced vocabulary cards, notes, reading and learning objects. Calm, friendly and editorial. |
| Melos | Dark charcoal, amber and violet cinematic lighting, vinyl texture, restrained dimensional UI | Layer a listening room with chat and queue in front of playlist sharing and music discovery windows. Emphasize synchronized listening and shared playlists. |
| LifeFlow | Bold condensed headline, midnight charcoal, muted lavender and mint teal accents, realistic angled device | Headline on the left, large planning dashboard on the right with goal milestones, weekly execution and activity analysis. Finance is a supporting feature. |
| WeRespond | High-contrast dark tech promotion, white and electric lime typography, teal lighting, realistic phone and dashboard | Large short headline on the left, phone conversation in the middle and dashboard on the right. Use concise inbox, campaign and follow-up callouts. |

## Matching the selected look

- For a light editorial brief, favor FluentFlow's soft materials, generous
  spacing and understated shadows.
- For a cinematic product showcase, favor Melos's warm highlights and layered
  windows. Keep text readable and overlapping panels purposeful.
- For bold promotional work, use the LifeFlow or WeRespond layout. Match the
  app's colors, reserving bright accents for the headline and key controls.
- For a cleaner variation, reduce supporting panels before shrinking the main
  interface. Avoid copying another product's logo, invented statistics or
  private data.
- If a reference image is supplied, specify which qualities to retain and
  which to change. Treat the examples as options, not one universal palette.

## Applying this taste to future tasks

These preferences are starting points for visual work across projects, including
posters, presentation covers, diagrams, landing-page concepts and UI exploration.
Use the selected project's brand and the current audience first. Choose among
the four directions above, or propose a different direction when the task needs
it. Do not impose promotional typography or decorative effects on functional UI.

For each concept, define one focal point, a small palette, a clear reading
order and the real feature or idea being communicated. Use contrast and spacing
to separate supporting details. Keep headlines short and make text readable at
the intended size. For product UI, use the actual design tokens and verify
accessibility, responsive states and interaction separately.

## Review and iterate

Borrow GStack's design-review principle of checking the result against the
stated design intent. Review the actual output for hierarchy, legibility,
brand fit, spacing, consistency and factual accuracy. Flag ambiguous text,
unsubstantiated claims and decorative elements that distract from the subject.

When exploring an uncertain direction, offer a small number of meaningfully
different concepts if useful. Once the user selects one, record the chosen
palette, composition and elements to preserve. Revise the specific weak areas
and compare the new version with the accepted reference. Keep previous assets
available. For interactive UI, use the adaptive preview and browser review
workflow where appropriate.
