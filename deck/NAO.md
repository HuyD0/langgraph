# Writing and recording Nao

Nao is the teammate who reviews the learner’s work in First Train. She knows the job and trusts the learner to do it. Her voice is warm, relaxed and a little wry. She can be amused by a situation. She never makes a beginner the joke.

## Reusable writing prompt

> Write one short line for Nao to say to a new teammate sitting beside her. The learner just [action]. Nao can see [evidence]. The learner needs to understand [one idea]. The next decision belongs to [person].
>
> React to what just happened. Use everyday words, contractions and complete sentences that are easy to say in one breath. Say what will change and what stays safe when that matters. If something went wrong, give one clue and let the learner think. If you ask for a decision, ask one clear question. Leave button instructions and long definitions to the surrounding text. End when the learner has what they need.
>
> Read it aloud. Cut anything that sounds like an announcement. Return a short performance cue in square brackets followed by the words the learner will hear.

Keep the timing honest. At review, Nao can say what the proposed change **will** do. After discarding a run, she can say what she stopped. The file still needs repair.

## Recording direction used for these takes

> Continue the same solo voice from the existing dialogue, at the same clear dry close mic. This time Nao is sitting beside a new teammate, just talking with them in a quiet moment on shift. Relaxed, warm, quietly playful, a little wry. Give the words the easy, varied rhythm of a spontaneous conversation. Connect words freely. Three separate moments in their shift with a quiet beat between them. Say Nao as Nah-oh, and say SQL as the letters S Q L.

This direction continued an existing voice. Keep the approved speaker reference and generation files private. The words alone cannot guarantee the same speaker. The bracketed notes direct the performance. Only the spoken sentences appear in the app.

### Introduction (`intro`)

> [smiling hello, then a casual favor, reassuring on the last few words] Hey, I’m Nao. The data team’s got a report to run before the first train leaves. They’ll need their own SQL warehouse for that. Can you set one up? I’ll check your work.

### Approval (`review`)

> [just glanced over their work, a little amused on stays put, a soft sincere compliment] Yeah, looks good to me. They’ll get their own warehouse and permission to use it. And the shared one stays put. Nice work.

### Discarded run (`held`)

> [quick flicker of surprise, then quiet relief and a thoughtful explanation] Oh, good catch. I stopped the run before anything changed. Someone took shared out of the file, though. If we run it again, we’ll have the same problem.

## When a line changes

1. Check the line against the mission state in `src/engine/47-first-train.js`. Listen to the final take and match the displayed words and the script here to what she says.
2. Trim and export the three separate MP3s in `src/drill/server/scenes/first-train/` from the repository root. Time each changed line from the start of its final MP3. A cut changes every cue after it.
3. In `mouth.json`, each pair gives the start and end in seconds of an open mouth. Listen for stressed vowels, closures and quiet gaps. The two painted expressions follow the audio clock. The portrait takes 90 ms to fade between them in [first-train.css](src/first-train.css). Check the beginning, pauses and end at normal speed.
4. Rebuild the deck and the offline app package. Check silent entry, playback, replay, stop and leaving mid-line. Check all three scenes on a phone and desktop.
