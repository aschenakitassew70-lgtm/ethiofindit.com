# FINDIT ETHIO — Cloud Functions & Cloud Scheduler Activation Guide

This blueprint is provided **separately** because Firebase Cloud Functions and Cloud Scheduler cannot be deployed inside the Starter Tier / AI Studio container environment.

## Exact Steps to Activate External Always-On Cloud Functions
1. Upgrade Google Cloud / Firebase project `hypnic-analog-sk4jk` to the **Blaze (Pay-as-you-go)** plan in the Firebase Console.
2. Install the Firebase CLI on a workstation with IAM access: `npm i -g firebase-tools`.
3. Authenticate: `firebase login`.
4. From this directory:
   ```bash
   cd functions && npm install
   cd ..
   firebase use hypnic-analog-sk4jk
   firebase deploy --only functions
   ```
5. Verify scheduled triggers exist under Google Cloud Console → **Cloud Scheduler** (`autonomousAcquisitionTick` every 15 min, `autonomousWatchdog` every 60 min).
6. Grant minimum IAM (`roles/datastore.user`) to the runtime service account only if invoking Firestore directly from Express outside Cloud Functions.
