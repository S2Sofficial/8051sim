# Quick Reference

## Commands

```bash
# install dependencies
npm install

# run development server
npm run dev

# production build
npm run build

# preview production build
npm run preview

# lint
npm run lint
```

## Key Files

- `src/main.jsx`: application bootstrap
- `src/App.jsx`: top-level simulator layout, navbar, and workspace orchestration
- `src/utils/storage.js`: browser persistence for local user profiles, PFP, saved codes, and drafts
- `src/components/UserProfileMenu.jsx`: local profile modal, PFP upload, code history, multi-select export & delete
- `src/components/SaveCodeModal.jsx`: browser save dialog under active user profile
- `src/components/trainer/`: unrestricted `ST8051-01` & `AT89S51` hardware trainer kits

## Related Docs

- `README.md`
- `SETUP_QUICK.md`
- `TEST_PROGRAMS.md`
- `CHANGELOG.md`
