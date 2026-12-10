// Wallets verify an Android app through Digital Asset Links on an https domain (MWA spec). This domain hosts
// /.well-known/assetlinks.json naming app.snapcap.android and its signing keys; Phantom refuses anything else,
// and Seeker Connect needs an https identity too.
export const APP_IDENTITY = {
  icon: 'icon.png',
  name: 'Snapcap',
  uri: 'https://siddhant-k08.github.io/snapcap/',
}
