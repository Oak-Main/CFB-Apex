import assert from "node:assert/strict";
import test from "node:test";

function completedWithoutFindings(review, expectedHead) {
  return review?.status === "completed"
    && review.commit_sha === expectedHead
    && review.has_any_findings === false
    && review.has_unresolved_findings === false;
}

const expectedHead = "c03988e8e9a6ba1370a9e7bf32278d3d75e1f617";
const cleanReview = {
  commit_sha: expectedHead,
  status: "completed",
  has_any_findings: false,
  has_unresolved_findings: false,
};

test("accepts a completed review with no findings on the requested commit", () => {
  assert.equal(completedWithoutFindings(cleanReview, expectedHead), true);
});

test("rejects a review that is still running", () => {
  const review = { ...cleanReview, status: "running" };
  assert.equal(completedWithoutFindings(review, expectedHead), false);
});
