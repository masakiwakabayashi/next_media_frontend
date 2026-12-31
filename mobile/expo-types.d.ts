// expo-env.d.ts は `expo start` が生成して .gitignore に入っているため、CI にはない。
// global.css の import（`*.css` の型）など、expo/types が宣言する型を CI の型チェックでも使えるようにする。
/// <reference types="expo/types" />
