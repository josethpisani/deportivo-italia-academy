// A parent can be managed only from a branch with a linked athlete, or from
// the branch where the administrator created the still-unlinked account.
export async function branchParentAccounts(sql, sedeId, parentId = null) {
  return sql`
    SELECT p.id, p.email, p.full_name, p.status, p.password_hash IS NOT NULL AS has_password,
           p.last_login_at, p.created_at
    FROM parent_accounts p
    WHERE (${parentId}::text IS NULL OR p.id::text = ${parentId}) AND (
      EXISTS (SELECT 1 FROM parent_athletes l WHERE l.parent_id = p.id AND l.sede_id = ${sedeId})
      OR EXISTS (SELECT 1 FROM app_data scope WHERE scope.key = 'parent_scope:' || p.id::text
        AND scope.value ? ${sedeId})
    )
    ORDER BY p.created_at DESC
  `;
}
