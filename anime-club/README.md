# Anime клуб

Найзуудын хаалттай сайт. Зөвхөн албан ёсны сувгийн эсвэл өөрсдийн хийсэн YouTube бичлэг нэмнэ.

## Тохируулах
1. Firebase консолд **шинэ** төсөл нээнэ (батнабынхыг бүү ашигла). Authentication-д Google болон Email/Password, мөн Firestore-г асаана.
2. Web app нэмээд утгуудыг `.env.local` файлд хийнэ (`.env.example`-ийг үз).
3. Firestore-д `members` цуглуулга үүсгэнэ. Баримтын ID нь найзын Gmail (жижиг үсгээр), талбар нь `name` (string). Өөртөө `admin` (boolean, true) нэмнэ.
4. Байршуулах:

```bash
npm install && npm run build && npx firebase-tools deploy --project ТӨСЛИЙН_ID
```
