# Test Plan and Results — VisitorMoments

## 1. Testing approach

This project uses a manual test plan for the visitor workflow, upload validation, slideshow, returning visitors, consent, admin operations, and recovery behavior. The project also includes `pytest` in its dependencies; automated test coverage should be added or run if test files are present in the final repository.

**Evidence note:** The functional results below are recorded from checks the developer reported during development. They have not been independently re-executed in this documentation-generation session.

## 2. Developer-reported manual test results

| # | Test | Expected result | Reported result |
|---:|---|---|---|
| 1 | Request `/api/slideshow/photos` | API returns slideshow queue/settings JSON | Reported successful |
| 2 | Open `/slideshow` | TV display page loads | Reported successful |
| 3 | Upload a new photo while slideshow is open | New photo appears without manual page refresh | Reported successful |
| 4 | Register again with the same phone number | Existing visitor is recognized and previous photo count is returned | Reported successful |
| 5 | Check returning visitor slideshow queue | Eligible old and new photos are included | Reported successful |
| 6 | Save admin slideshow settings | Settings persist and are reflected by slideshow | Reported successful |
| 7 | Set slide duration to 5 seconds | Slide duration changes to 5 seconds | Reported successful |
| 8 | Change display order | Oldest-first and newest-first ordering work | Reported successful |
| 9 | Pause and resume autoplay | Playback pauses and resumes | Reported successful |
| 10 | Submit two uploads at nearly the same time | Both uploads succeed without filename collision or duplicate records | Reported successful |
| 11 | Submit without checking consent | Upload is blocked | Reported successful |
| 12 | Check slideshow eligibility after consented upload | Consented photo appears; unconsented photo does not | Reported successful |
| 13 | Remove an image file from disk while its database record remains | Missing image is skipped and other slideshow images continue | Reported successful |
| 14 | Restore the missing image | Image can be served again | Reported successful |
| 15 | Disconnect and reconnect network during slideshow | Socket.IO reconnects and queue refreshes | Reported successful |
| 16 | Withdraw photo consent through admin workflow | Photo disappears from slideshow eligibility and remains stored for admin review | Reported successful |
| 17 | Refresh slideshow after withdrawal | Withdrawn photo remains absent | Reported successful |
| 18 | Restart Flask | Saved settings remain in MongoDB and eligible queue loads | Reported successful |
| 19 | Check duplicate handling, fullscreen, and empty slideshow state | UI handles these cases | Reported successful |

## 3. Additional checks required before public submission

These checks should be run against the final code after all security changes are saved.

| # | Check | Expected result | Status |
|---:|---|---|---|
| 1 | Upload a text file renamed to `.jpg` | Backend rejects it as invalid image content | Not independently verified here |
| 2 | Upload an image larger than 5 MB | Backend rejects it | Not independently verified here |
| 3 | Upload more than 10 images | Backend rejects the batch | Not independently verified here |
| 4 | Send a POST request without a CSRF token | Request is rejected | Not independently verified here |
| 5 | Attempt admin API access without a session | Request is rejected | Not independently verified here |
| 6 | Attempt repeated incorrect admin logins | Login rate limit is enforced | Confirm the rate-limit change is present |
| 7 | Request a withdrawn photo's old `/media/...` URL directly | Server returns not found/denies access | Confirm direct-media consent check is present |
| 8 | Start application with missing `SECRET_KEY` | Application refuses unsafe configuration | Confirm configuration change is present |
| 9 | Check `.gitignore` and Git status | `.env` and uploaded private photos are not committed | Not independently verified here |
| 10 | Run `pytest` | Automated tests execute and results are recorded | Not independently verified here |

## 4. How to run automated tests

From the project directory with the virtual environment activated:

```powershell
pytest -q
```

If no tests have been created yet, do not report a passing automated test result. Add tests or rely on a clearly documented manual test plan with actual results.

## 5. Final test record

Before submission, update this file with:

- Date of the final test run.
- Python and MongoDB versions.
- Exact command used.
- Actual pass/fail results.
- Any known issue that remains unresolved.

Do not change a `Not independently verified here` entry to `Passed` unless the check has actually been performed.
