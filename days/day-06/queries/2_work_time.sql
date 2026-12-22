-- Question 2: where does the WORK go?
-- Work = the time someone is actively busy with a step (ended_at minus started_at).

SELECT
    step,
    COUNT(*)                                                AS times_done,
    ROUND(AVG(date_diff('minute', started_at, ended_at)))   AS avg_work_minutes
FROM log
GROUP BY step
ORDER BY avg_work_minutes DESC;
