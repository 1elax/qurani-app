# The sound of the film

Nothing here is downloaded. Each loop is drawn in the browser by
`src/lib/sound/engine.ts` from filtered noise and a few resonances, so the
page ships no audio files and no recording of anyone else's: stability of
the site's dependencies is worth more than originality of timbre, and a
synthesised room is honest about being one.

| name        | made of                                          |
| ----------- | ------------------------------------------------ |
| `hills`     | wind over a ridge: band-limited noise, slow swell |
| `city`      | a distant city: a handful of quiet, low partials  |
| `haram`     | the courtyard: thin shimmer high, a warm low bed  |
| `valleys`   | air in a hollow                                   |
| `bell`      | one struck bell, rendered on first use only       |

Loops are rendered once per session into AudioBuffers (a buffer loops to
the sample; an <audio> element leaves a gap at every turn) and are fetched
or built only after the reader asks for sound.