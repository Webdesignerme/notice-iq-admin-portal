# Notice IQ

Notice IQ is a beginner-friendly college notice manager built with HTML, CSS, JavaScript, and Firebase. Students can browse and search notices; administrators can publish, edit, and remove notices and attach PDF files.

## Live demo

The public demo uses browser-local sample data; choose **Open as student** or **Open as admin**. Demo changes are saved in your browser and are not shared with other visitors.

Once deployed, visit [Notice IQ Demo](https://webdesignerme.github.io/notice-iq-demo/).

## Run the project

This is a static website. Open it through a local web server (not as a `file://` URL), for example with the VS Code Live Server extension or:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

### Try it immediately

Firebase configuration is not required for the demo. Without configured Firebase values, the app automatically opens in demo mode:

- Choose **Open as student** to browse, search, and filter notices.
- Choose **Open as admin** to create, edit, and delete notices.

Demo data is saved in the browser with `localStorage`. Uploaded demo PDFs are stored as browser data URLs. Clearing site data resets the demo.

## Connect Firebase

1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/).
2. Register a **Web app** in the project settings and copy its configuration.
3. Open `firebase-config.js` and replace the example values with your web app config.
4. In **Authentication → Sign-in method**, enable **Email/Password**.
5. Create a **Cloud Firestore** database and publish the rules from `firestore.rules`.
6. Create a **Firebase Storage** bucket and publish the rules from `storage.rules`.
7. Serve the website locally as described above, then register a student account.
8. To grant administrator access, find the account's UID in **Authentication → Users**. In Firestore, create `users/{UID}` with fields `name` (string), `email` (string), and `role` (string) set to `admin`. Do this only for trusted college administrators.

New sign-ups are always students. Never grant the `admin` role through the registration form. Firebase web configuration is safe to include in a client app; access control is enforced by the Firebase security rules, not by hiding the config.

## Features

- Email/password sign-up and sign-in
- Student and administrator roles
- Search notices by title or description
- Filter by department and important notices
- Admin create/edit/delete actions
- PDF upload, download, and removal from Firebase Storage
- Optional notice expiry date and important flag
- Responsive layout for phones and desktops

## Data model

- `users/{uid}`: `name`, `email`, `role`
- `notices/{noticeId}`: `title`, `description`, `department`, `important`, `expiryDate`, `fileName`, `fileUrl`, `storagePath`, `createdAt`, `updatedAt`, `createdBy`
- Storage files: `notices/{uid}/{uniqueFileName}.pdf`

Expired notices are hidden from the student notice list. Firestore timestamps are written by the app and notices are sorted newest first.
