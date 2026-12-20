# Excalibur direct runtime

Private owner code from masadawan99/Excalibur v1.2.2 at commit
`86fd77af079bf355b99347e7dd6d8b9845c243a9`. Keep this repository private.
The MoviesPK license does not cover these upstream files.

The runtime subset contains VERSION and three unmodified TypeScript files
under packages/gateway/src. Only runtime imports are included. The type-only
Diagnosis import is erased by tsx. The package manifest and lock are local.

For an upgrade, refresh these files from an approved release, review changed
runtime imports, update the version check in the Python transport and tests,
and dry-run both workflows before rollout.
