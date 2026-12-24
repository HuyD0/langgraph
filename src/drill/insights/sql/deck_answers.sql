-- The platform deck, one row per person per question: their first answer. When a question's words, choices or right answer
-- change it counts as a new one, so an old answer is never laid against new words. The words come from the event, as the learner saw them.
CREATE OR REPLACE VIEW `{insights_catalog}`.drill_insights.deck_answers (
  learner COMMENT 'Work email of the learner, in lower case. Rows written by the app itself are left out.',
  learner_name COMMENT 'Name taken from the email, such as Sam Kim. Use it to show people; use learner to tell two people apart.',
  answered_at COMMENT 'When this person first answered the question.',
  answered_date COMMENT 'The day of the first answer (a UTC day).',
  question_id COMMENT 'Short code of the question in the deck, such as C1.10 or path.13. It stays the same when the wording changes.',
  question COMMENT 'The question as this person saw it.',
  wording_code COMMENT 'Short code of the question as it stood: its words, its choices and its right answer. A new code means one of them was changed.',
  chapter_number COMMENT 'Number of the chapter the question is about. 0 for questions after the two chapters.',
  chapter COMMENT 'Chapter 1, Chapter 2, or After the chapters (the final questions, the ticket of your own and the optional parts).',
  question_mode COMMENT 'Normal or Hard: the kind of questions the person had chosen.',
  first_pick COMMENT 'The words of the first choice picked. Empty when the person read on without answering.',
  right_answer COMMENT 'The words of the right choice at the time.',
  is_right_first_time COMMENT 'True when the first choice picked was right. Empty when the person read on without answering, so leave those rows out of a rate.',
  result COMMENT 'How it ended, in words: Right first time, Right on a later try, Missed, Answer shown (after a wrong pick), or Read on without answering (the deck then shows the answer).',
  saw_clue COMMENT 'True when the deck showed a clue after a wrong pick.',
  device COMMENT 'Phone or Computer, by the width of the window.',
  deck_version COMMENT 'Short code of the deck version the person was on. It changes with every change to the deck.'
)
COMMENT 'The platform deck: one row per person per question, with the first answer only. A second go already knows the answer, so it is left out. A question whose words, choices or right answer changed starts again as a new one.'
AS
WITH raw AS (
  SELECT
    ev.id,
    lower(ev.owner) AS learner,
    ev.at,
    get_json_object(ev.detail, '$.question') AS question_id,
    get_json_object(ev.detail, '$.asked') AS question,
    get_json_object(ev.detail, '$.code') AS wording_code,
    coalesce(try_cast(get_json_object(ev.detail, '$.chapter') AS INT), 0) AS chapter_number,
    get_json_object(ev.detail, '$.mode') AS mode,
    from_json(get_json_object(ev.detail, '$.picked'), 'array<string>') AS picked,
    get_json_object(ev.detail, '$.right') AS right_answer,
    coalesce(get_json_object(ev.detail, '$.first_right') = 'true', false) AS first_right,
    coalesce(get_json_object(ev.detail, '$.last_right') = 'true', false) AS last_right,
    coalesce(get_json_object(ev.detail, '$.clue') = 'true', false) AS clue,
    coalesce(get_json_object(ev.detail, '$.shown') = 'true', false) AS shown,
    coalesce(get_json_object(ev.detail, '$.phone') = 'true', false) AS phone,
    get_json_object(ev.detail, '$.version') AS version
  FROM `{lakebase_catalog}`.drill.events ev
  WHERE ev.kind = 'deck_answered' AND lower(ev.owner) LIKE '%@%'
),
ranked AS (
  SELECT raw.*, ROW_NUMBER() OVER (PARTITION BY raw.learner, raw.question_id, raw.wording_code ORDER BY raw.at, raw.id) AS nth
  FROM raw
)
SELECT
  k.learner,
  trim(initcap(regexp_replace(substring_index(k.learner, '@', 1), '[._-]+', ' '))) AS learner_name,
  timestamp_seconds(k.at) AS answered_at,
  date_from_unix_date(CAST(floor(k.at / 86400) AS INT)) AS answered_date,
  k.question_id,
  k.question,
  k.wording_code,
  k.chapter_number,
  CASE WHEN k.chapter_number = 0 THEN 'After the chapters' ELSE concat('Chapter ', k.chapter_number) END AS chapter,
  CASE WHEN k.mode = 'hard' THEN 'Hard' ELSE 'Normal' END AS question_mode,
  try_element_at(k.picked, 1) AS first_pick,
  k.right_answer,
  CASE WHEN try_element_at(k.picked, 1) IS NOT NULL THEN k.first_right END AS is_right_first_time,
  CASE
    WHEN try_element_at(k.picked, 1) IS NULL THEN 'Read on without answering'
    WHEN k.first_right THEN 'Right first time'
    WHEN k.shown THEN 'Answer shown'
    WHEN k.last_right THEN 'Right on a later try'
    ELSE 'Missed'
  END AS result,
  k.clue AS saw_clue,
  CASE WHEN k.phone THEN 'Phone' ELSE 'Computer' END AS device,
  k.version AS deck_version
FROM ranked k
WHERE k.nth = 1
