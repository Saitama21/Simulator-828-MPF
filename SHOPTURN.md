# V7.1 — ShopTurn structural inspector

Reads internal F_* calls, preserves argument order and empty fields, resolves F_CON label spans. The original G-code engine is unchanged. The contour view is geometry only, restricted to explicit supported absolute G18 blocks (no RND/CHR or G91); no material removal or cycle execution is claimed. The ShopTurn Start and Finish buttons remain disabled. Test: node tests/shopturn.test.cjs. No machine code is generated. The user's production archive is not included.
