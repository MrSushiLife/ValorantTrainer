# ValoTrainer (VaTr)

Appli pour joueurs de Valorant : rang, RR et MMR, stats par map et par agent, sensi, échauffement, stand de tir à ta sensi, clips, amis, messages et sessions. Chacun crée son compte avec son lien tracker.gg.

## Mise en ligne (gratuit)

1. Sur https://dash.cloudflare.com, va dans **Workers & Pages**, crée une application en important ce dépôt, garde les réglages proposés et déploie. Le nom du projet doit rester `valoranttrainer`.
2. Ouvre tout de suite l'adresse en `.workers.dev` et crée ton compte : **le premier compte créé est l'admin**.
3. Dans **Réglages, Admin**, colle une clé gratuite créée sur https://api.henrikdev.xyz/dashboard/. Elle sert à tous les comptes.
4. Au même endroit, mets un code d'invitation si tu veux réserver l'appli à tes potes.

La clé peut aussi être un secret Cloudflare nommé `HENRIK_KEY`. Ne la mets jamais dans ce dépôt.

Démo sans compte : ajoute `?demo` à l'adresse.

## Bon à savoir

- Les stats viennent de l'API non officielle HenrikDev : tracker.gg n'ouvre pas la sienne pour Valorant. L'historique se complète au fil des visites, 600 parties gardées par joueur.
- Rien ne prouve qu'un compte appartient vraiment au joueur dont il suit le tracker. Les amis s'ajoutent donc par demande acceptée.
- Clips : 200 Mo chacun, 1 Go par personne, 4 Go en tout. Quiconque a l'adresse exacte d'une vidéo peut la lire ; cette adresse est aléatoire.
- Mot de passe oublié : l'admin en crée un provisoire dans les réglages.

## Code

- `src/index.js` : serveur, comptes et données. `src/riot.js` : stats. `src/clip.js` : vidéos. `src/push.js` : notifications.
- `public/js/` : un fichier par écran. `intro.js` : animations d'ouverture. `aim.js` : stand de tir. `calc.js` : calculs. `demo.js` : données inventées.
- `public/style.css` : les deux thèmes sont en haut du fichier.

`npm install`, puis `npm run dev`. Tests : `npm test` et `npm run test:api`.

## Mentions

ValoTrainer n'est pas approuvé par Riot Games et ne reflète pas les opinions de Riot Games ni de quiconque participant officiellement à la production ou à la gestion des propriétés de Riot Games. Images du jeu : valorant-api.com. Police Archivo sous licence OFL. Les polices « Valorant » et « Lokeya » restent soumises aux conditions de leurs auteurs.
