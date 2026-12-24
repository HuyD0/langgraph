-- The platform deck, one row per question and wording: which questions to rewrite first, and why.
-- Built from each person's first answer (deck_answers) and the rating as it stands (deck_ratings); the raw events say only when
-- a wording was last used.
CREATE OR REPLACE VIEW `{insights_catalog}`.drill_insights.deck_questions (
  question_id COMMENT 'Short code of the question in the deck, such as C1.10 or path.13. It stays the same when the wording changes, so an old and a new version are two rows with one id.',
  question COMMENT 'The question as people saw it.',
  wording_code COMMENT 'Short code of the question as it stood: its words, its choices and its right answer. Join on question_id and this.',
  is_current_wording COMMENT 'True for the wording of each question_id that was used last. False for one that has been replaced: leave it out when choosing what to rewrite. A new wording takes over with its first answer or rating.',
  chapter_number COMMENT 'Number of the chapter the question is about. 0 for questions after the two chapters. Sort by this.',
  chapter COMMENT 'Chapter 1, Chapter 2, or After the chapters (the final questions, the ticket of your own and the optional parts).',
  right_answer COMMENT 'The words of the right choice.',
  people_answered COMMENT 'Different people who picked a choice.',
  right_first_time COMMENT 'Of those, how many picked the right choice first.',
  right_first_time_rate COMMENT 'right_first_time divided by people_answered, from 0 to 1. Show people_answered beside it; below 5 people it says little. Empty when nobody has picked a choice.',
  saw_a_clue COMMENT 'People who were given a clue after a wrong pick.',
  answer_shown COMMENT 'People who picked wrong and were then shown the answer.',
  read_without_answering COMMENT 'People who went on without picking anything; the deck then shows the answer. Not counted in people_answered or in the rate.',
  most_common_wrong_pick COMMENT 'The wrong choice most often picked first, in words. Empty when nobody missed it.',
  thumbs_up COMMENT 'People whose rating of the question is thumbs up now.',
  thumbs_down COMMENT 'People whose rating of the question is thumbs down now.',
  thumbs_down_when_right COMMENT 'Thumbs down from people who were right first time. The strongest sign that the question itself is the problem. With thumbs_down_when_missed it may add up to less than thumbs_down: some people rate without a pick on record.',
  thumbs_down_when_missed COMMENT 'Thumbs down from people whose first pick was wrong.',
  top_reason COMMENT 'The reason most often tapped with a thumbs down. Empty when none was tapped.',
  notes_written COMMENT 'Thumbs down that came with a written note. Read the notes in deck_ratings.',
  last_used_date COMMENT 'The last day someone answered or rated this wording.'
)
COMMENT 'The platform deck: one row per question and wording, with how people did on it and what they thought of it. Use it to choose which questions to rewrite first: most thumbs down, then the lowest right-first-time rate.'
AS
WITH used AS (
  -- Every answer and rating, not only the first: a wording that was brought back is the current one again.
  SELECT get_json_object(ev.detail, '$.question') AS question_id, get_json_object(ev.detail, '$.code') AS wording_code, max(ev.at) AS last_at
  FROM `{lakebase_catalog}`.drill.events ev
  WHERE ev.kind IN ('deck_answered', 'deck_rated') AND lower(ev.owner) LIKE '%@%'
  GROUP BY get_json_object(ev.detail, '$.question'), get_json_object(ev.detail, '$.code')
),
answered AS (
  SELECT
    da.question_id,
    da.wording_code,
    max(da.question) AS question,
    max(da.chapter_number) AS chapter_number,
    max(da.chapter) AS chapter,
    max(da.right_answer) AS right_answer,
    COUNT(da.first_pick) AS people_answered,
    COUNT_IF(da.is_right_first_time) AS right_first_time,
    COUNT_IF(da.saw_clue) AS saw_a_clue,
    COUNT_IF(da.result = 'Answer shown') AS answer_shown,
    COUNT_IF(da.first_pick IS NULL) AS read_without_answering
  FROM `{insights_catalog}`.drill_insights.deck_answers da
  GROUP BY da.question_id, da.wording_code
),
rated AS (
  SELECT
    dr.question_id,
    dr.wording_code,
    max(dr.question) AS question,
    max(dr.chapter_number) AS chapter_number,
    max(dr.chapter) AS chapter,
    max(dr.right_answer) AS right_answer,
    COUNT_IF(dr.rating = 'Thumbs up') AS thumbs_up,
    COUNT_IF(dr.rating = 'Thumbs down') AS thumbs_down,
    COUNT_IF(dr.rating = 'Thumbs down' AND dr.is_right_first_time) AS thumbs_down_when_right,
    COUNT_IF(dr.rating = 'Thumbs down' AND NOT dr.is_right_first_time) AS thumbs_down_when_missed,
    COUNT_IF(dr.note IS NOT NULL) AS notes_written
  FROM `{insights_catalog}`.drill_insights.deck_ratings dr
  WHERE dr.rated_about = 'Question'
  GROUP BY dr.question_id, dr.wording_code
),
wrong_picks AS (
  SELECT da.question_id, da.wording_code, da.first_pick, COUNT(*) AS n
  FROM `{insights_catalog}`.drill_insights.deck_answers da
  WHERE NOT da.is_right_first_time AND da.first_pick IS NOT NULL
  GROUP BY da.question_id, da.wording_code, da.first_pick
),
top_wrong AS (
  SELECT wp.question_id, wp.wording_code, max_by(wp.first_pick, struct(wp.n, wp.first_pick)) AS most_common_wrong_pick
  FROM wrong_picks wp
  GROUP BY wp.question_id, wp.wording_code
),
reason_counts AS (
  SELECT dr.question_id, dr.wording_code, x.reason, COUNT(*) AS n
  FROM `{insights_catalog}`.drill_insights.deck_ratings dr
  LATERAL VIEW explode(split(dr.reasons, ', ')) x AS reason
  WHERE dr.rated_about = 'Question'
  GROUP BY dr.question_id, dr.wording_code, x.reason
),
top_reasons AS (
  SELECT rc.question_id, rc.wording_code, max_by(rc.reason, struct(rc.n, rc.reason)) AS top_reason
  FROM reason_counts rc
  GROUP BY rc.question_id, rc.wording_code
)
SELECT
  coalesce(a.question_id, r.question_id) AS question_id,
  coalesce(a.question, r.question) AS question,
  coalesce(a.wording_code, r.wording_code) AS wording_code,
  ROW_NUMBER() OVER (
    PARTITION BY coalesce(a.question_id, r.question_id)
    ORDER BY u.last_at DESC, coalesce(a.wording_code, r.wording_code)) = 1 AS is_current_wording,
  coalesce(a.chapter_number, r.chapter_number) AS chapter_number,
  coalesce(a.chapter, r.chapter) AS chapter,
  coalesce(a.right_answer, r.right_answer) AS right_answer,
  coalesce(a.people_answered, 0) AS people_answered,
  coalesce(a.right_first_time, 0) AS right_first_time,
  try_divide(a.right_first_time, a.people_answered) AS right_first_time_rate,
  coalesce(a.saw_a_clue, 0) AS saw_a_clue,
  coalesce(a.answer_shown, 0) AS answer_shown,
  coalesce(a.read_without_answering, 0) AS read_without_answering,
  tw.most_common_wrong_pick,
  coalesce(r.thumbs_up, 0) AS thumbs_up,
  coalesce(r.thumbs_down, 0) AS thumbs_down,
  coalesce(r.thumbs_down_when_right, 0) AS thumbs_down_when_right,
  coalesce(r.thumbs_down_when_missed, 0) AS thumbs_down_when_missed,
  tr.top_reason,
  coalesce(r.notes_written, 0) AS notes_written,
  date_from_unix_date(CAST(floor(u.last_at / 86400) AS INT)) AS last_used_date
FROM answered a
FULL OUTER JOIN rated r ON r.question_id = a.question_id AND r.wording_code = a.wording_code
LEFT JOIN used u ON u.question_id = coalesce(a.question_id, r.question_id) AND u.wording_code = coalesce(a.wording_code, r.wording_code)
LEFT JOIN top_wrong tw ON tw.question_id = coalesce(a.question_id, r.question_id) AND tw.wording_code = coalesce(a.wording_code, r.wording_code)
LEFT JOIN top_reasons tr ON tr.question_id = coalesce(a.question_id, r.question_id) AND tr.wording_code = coalesce(a.wording_code, r.wording_code)
