-- The platform deck, one row per person who opened it: how far they got and how the questions went.
CREATE OR REPLACE VIEW `{insights_catalog}`.drill_insights.deck_learners (
  learner COMMENT 'Work email of the learner, in lower case. Rows written by the app itself are left out.',
  learner_name COMMENT 'Name taken from the email, such as Sam Kim. Use it to show people; use learner to tell two people apart.',
  first_opened_date COMMENT 'The first day this person used the deck (a UTC day).',
  last_used_date COMMENT 'The last day this person used the deck (a UTC day).',
  visits COMMENT 'Times this person opened the deck. A reload in the same tab is the same visit.',
  chapters_finished COMMENT 'How many of the two chapters this person has finished.',
  questions_answered COMMENT 'Different questions where this person picked a choice. A question that was changed later counts as a new one.',
  right_first_time COMMENT 'Of those, how many were right on the first pick.',
  right_first_time_rate COMMENT 'right_first_time divided by questions_answered, from 0 to 1. Empty when no question was answered.',
  read_without_answering COMMENT 'Questions this person went past without picking anything; the deck then shows the answer. Not counted in questions_answered or in the rate.',
  thumbs_up COMMENT 'Questions and chapters this person rates thumbs up now.',
  thumbs_down COMMENT 'Questions and chapters this person rates thumbs down now.'
)
COMMENT 'The platform deck: one row per person who opened it. The deck is a separate page anyone can be sent a link to, so using it never makes someone an active or new learner in the other views.'
AS
WITH used AS (
  SELECT
    lower(ev.owner) AS learner,
    date_from_unix_date(CAST(floor(min(ev.at) / 86400) AS INT)) AS first_date,
    date_from_unix_date(CAST(floor(max(ev.at) / 86400) AS INT)) AS last_date,
    COUNT(DISTINCT get_json_object(ev.detail, '$.visit')) AS visits,
    COUNT(DISTINCT CASE WHEN ev.kind = 'deck_chapter' THEN get_json_object(ev.detail, '$.chapter') END) AS chapters
  FROM `{lakebase_catalog}`.drill.events ev
  WHERE ev.kind IN ('deck_opened', 'deck_chapter', 'deck_answered', 'deck_rated') AND lower(ev.owner) LIKE '%@%'
  GROUP BY lower(ev.owner)
),
answered AS (
  SELECT
    da.learner,
    COUNT(da.first_pick) AS questions,
    COUNT_IF(da.is_right_first_time) AS right_first,
    COUNT_IF(da.first_pick IS NULL) AS read_on
  FROM `{insights_catalog}`.drill_insights.deck_answers da
  GROUP BY da.learner
),
rated AS (
  SELECT dr.learner, COUNT_IF(dr.rating = 'Thumbs up') AS ups, COUNT_IF(dr.rating = 'Thumbs down') AS downs
  FROM `{insights_catalog}`.drill_insights.deck_ratings dr
  GROUP BY dr.learner
)
SELECT
  u.learner,
  trim(initcap(regexp_replace(substring_index(u.learner, '@', 1), '[._-]+', ' '))) AS learner_name,
  u.first_date AS first_opened_date,
  u.last_date AS last_used_date,
  u.visits,
  u.chapters AS chapters_finished,
  coalesce(a.questions, 0) AS questions_answered,
  coalesce(a.right_first, 0) AS right_first_time,
  try_divide(a.right_first, a.questions) AS right_first_time_rate,
  coalesce(a.read_on, 0) AS read_without_answering,
  coalesce(r.ups, 0) AS thumbs_up,
  coalesce(r.downs, 0) AS thumbs_down
FROM used u
LEFT JOIN answered a ON a.learner = u.learner
LEFT JOIN rated r ON r.learner = u.learner
