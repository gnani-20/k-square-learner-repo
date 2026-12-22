-- Question 6: the procedure says only claims above Rs 1,00,000 need the supervisor. Is that what happens?

SELECT
    CASE WHEN amount_inr > 100000 THEN 'above 1 lakh' ELSE '1 lakh or less' END AS claim_size,
    COUNT(DISTINCT claim_id) AS claims_signed_by_supervisor
FROM log
WHERE step IN ('Supervisor approval', 'Sent back by supervisor')
GROUP BY claim_size;
