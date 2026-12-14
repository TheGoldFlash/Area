SELECT r.started_at, r.status AS run, n.node_id, n.status AS node, left(n.error, 80) AS error
FROM runs r
JOIN node_results n ON n.run_id = r.id
ORDER BY r.started_at DESC, n.started_at
LIMIT 20;
