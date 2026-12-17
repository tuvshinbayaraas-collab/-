// «C++ хичээл» (/code?tab=learn): short lessons from the first program to sorting, each with examples to run in the
// editor («Туршиж үзэх») and a task to try. Text: `code` between backticks.

export interface LessonPart {
  /** A paragraph. */
  p?: string;
  /** An example program (with what to give it, if it reads). */
  code?: string;
  input?: string;
  /** Something to remember, set apart. */
  note?: string;
  /** A task to do. */
  task?: string;
}
export interface Lesson {
  id: string;
  title: string;
  brief: string;
  parts: LessonPart[];
}

export const LESSONS: Lesson[] = [
  {
    id: 'hello',
    title: 'Анхны программ',
    brief: 'Программын бүтэц, дэлгэцэнд бичих',
    parts: [
      {p: 'C++ программ `main` функцээс эхэлж ажилладаг. `cout` нь дэлгэцэнд бичдэг, `endl` нь шинэ мөр эхлүүлнэ. Мөр бүрийн төгсгөлд `;` тавина.'},
      {
        code: `#include <iostream>
using namespace std;

int main() {
    cout << "Сайн уу, C++!" << endl;
    cout << 2 + 3 << endl;  // 5 гэж бичнэ
    return 0;
}`,
      },
      {p: '`#include <iostream>` нь оролт, гаралтын хэрэгслийг оруулж ирнэ. `using namespace std;` бичвэл `std::cout` гэхгүйгээр `cout` гэж бичиж болно. `//`-ийн ард бичсэн тайлбарыг компьютер уншихгүй.'},
      {note: 'Бодлого бодохдоо ихэвчлэн `#include <bits/stdc++.h>` гэж бичдэг. Энэ нь хэрэгтэй бүх сангаа нэг дор оруулна.'},
      {task: 'Өөрийн нэр, ангиа хоёр мөрөнд бичдэг программ бич.'},
    ],
  },
  {
    id: 'vars',
    title: 'Хувьсагч ба төрөл',
    brief: 'int, long long, double, char, string, bool',
    parts: [
      {p: 'Хувьсагч бол утга хадгалах нэртэй сав. Хувьсагч бүр төрөлтэй: `int` бүхэл тоо, `double` бутархай тоо, `char` нэг тэмдэгт, `string` үг, өгүүлбэр, `bool` үнэн/худал.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int nas = 16;
    double undur = 1.72;
    char useg = 'A';
    string ner = "Бат";
    bool suragch = true;
    cout << ner << " " << nas << " настай, " << undur << " м өндөр" << endl;
    cout << useg << " " << suragch << endl;  // true нь 1 гэж гарна
    return 0;
}`,
      },
      {p: '`int` нь ойролцоогоор ±2 тэрбум хүртэлх тоо хадгална. Үүнээс том тоонд `long long` хэрэглэнэ (±9·10¹⁸ хүртэл).'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int a = 2000000000;
    long long b = 2000000000;
    cout << a * 2 << endl;   // буруу гарна: int-ээс хэтэрлээ
    cout << b * 2 << endl;   // 4000000000
    return 0;
}`,
      },
      {note: 'Хариу том гарч болох бодлогод `long long` ашиглаарай. Олон бодлого үүн дээр л алддаг.'},
      {task: '`a = 7`, `b = 2.5` гэсэн хоёр хувьсагч үүсгээд нийлбэрийг нь хэвлэ.'},
    ],
  },
  {
    id: 'io',
    title: 'Оролт, гаралт',
    brief: 'cin-ээр унших, олон тоо унших, нарийвчлал',
    parts: [
      {p: '`cin >>` нь гараас (бодлогод бол тестийн оролтоос) утга уншина. Хоосон зай, шинэ мөр хамаагүй, дараагийн утгыг уншина.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int a, b;
    cin >> a >> b;
    cout << a + b << endl;
    return 0;
}`,
        input: '3 4',
      },
      {p: 'Бутархай тоог тодорхой оронтойгоор хэвлэхдээ `fixed << setprecision(k)` хэрэглэнэ.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    double r;
    cin >> r;
    double s = 3.14159265 * r * r;
    cout << fixed << setprecision(2) << s << endl;
    return 0;
}`,
        input: '2',
      },
      {note: 'Бодлогын гаралтад «Оролтын тоог оруулна уу» гэх мэт илүү үг бичихгүй. Зөвхөн хариугаа хэвлэнэ.'},
      {task: 'Гурван тоо уншаад арифметик дундажийг нь 2 оронтой хэвлэ.'},
    ],
  },
  {
    id: 'math',
    title: 'Арифметик үйлдэл',
    brief: '+ − * / %, бүхэл хуваалт, cmath',
    parts: [
      {p: 'Хоёр бүхэл тоог `/`-ээр хуваавал бутархай хэсэг нь хаягдана: `7 / 2` нь 3. `%` нь хуваахад гарах үлдэгдэл: `7 % 2` нь 1.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int a = 17, b = 5;
    cout << a / b << endl;          // 3
    cout << a % b << endl;          // 2
    cout << (double)a / b << endl;  // 3.4
    a += 3;                         // a = a + 3
    a++;                            // a = a + 1
    cout << a << endl;              // 21
    return 0;
}`,
      },
      {p: '`sqrt` (язгуур), `pow` (зэрэг), `abs` (модуль) зэрэг функц `<cmath>`-д байдаг (`bits/stdc++.h` дотор орсон).'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    cout << sqrt(16.0) << endl;   // 4
    cout << pow(2, 10) << endl;   // 1024
    cout << abs(-7) << endl;      // 7
    return 0;
}`,
      },
      {note: 'Тооны сүүлийн цифр `n % 10`, сүүлийн цифрийг нь хассан тоо `n / 10`. Энэ хоёрыг цифрийн бодлогод их хэрэглэнэ.'},
      {task: 'Гурван оронтой тоо уншаад цифрүүдийнх нь нийлбэрийг ол.'},
    ],
  },
  {
    id: 'if',
    title: 'Нөхцөл',
    brief: 'if, else, харьцуулах, && || !',
    parts: [
      {p: '`if` нь нөхцөл үнэн бол доторх кодыг ажиллуулна, `else` нь эсрэг тохиолдолд. Харьцуулах тэмдэг: `==` (тэнцүү), `!=` (тэнцүү биш), `<`, `>`, `<=`, `>=`.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    if (n % 2 == 0) {
        cout << "Тэгш" << endl;
    } else {
        cout << "Сондгой" << endl;
    }
    return 0;
}`,
        input: '7',
      },
      {p: '`&&` нь «ба», `||` нь «эсвэл», `!` нь «биш». Олон тохиолдлыг `else if`-ээр шалгана.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int onoo;
    cin >> onoo;
    if (onoo >= 90) cout << "A" << endl;
    else if (onoo >= 80) cout << "B" << endl;
    else if (onoo >= 70) cout << "C" << endl;
    else cout << "D" << endl;
    return 0;
}`,
        input: '85',
      },
      {note: '`=` нь утга олгоно, `==` нь харьцуулна. `if (a = 5)` гэж бичвэл алдаа гарахгүй ч буруу ажиллана.'},
      {task: 'Он уншаад өндөр жил мөн эсэхийг ол (4-т хуваагддаг, гэхдээ 100-д хуваагддаг бол 400-д хуваагдах ёстой).'},
    ],
  },
  {
    id: 'for',
    title: 'Давталт: for',
    brief: 'Тоолж давтах, нийлбэр, үржвэрийн хүснэгт',
    parts: [
      {p: '`for (эхлэл; нөхцөл; алхам)` нь кодыг олон удаа давтана. Жишээ нь 1-ээс n хүртэлх тоог нэмэх:'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    long long s = 0;
    for (int i = 1; i <= n; i++) {
        s += i;
    }
    cout << s << endl;
    return 0;
}`,
        input: '100',
      },
      {p: 'Давталт дотор давталт бичиж болно. Үржвэрийн хүснэгт:'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    for (int i = 1; i <= 5; i++) {
        for (int j = 1; j <= 5; j++) {
            cout << i * j << " ";
        }
        cout << endl;
    }
    return 0;
}`,
      },
      {task: 'n уншаад n! (1·2·…·n)-ийг ол. n = 20 үед ч зөв гарахаар бич.'},
    ],
  },
  {
    id: 'while',
    title: 'Давталт: while',
    brief: 'Нөхцөлтэй давталт, цифрүүд, break',
    parts: [
      {p: '`while (нөхцөл)` нь нөхцөл үнэн байх хооронд давтана. Хэдэн удаа давтахыг урьдчилж мэдэхгүй үед тохиромжтой.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    long long n;
    cin >> n;
    int too = 0, niilber = 0;
    while (n > 0) {
        niilber += n % 10;  // сүүлийн цифр
        n /= 10;            // сүүлийн цифрийг хасна
        too++;
    }
    cout << too << " цифртэй, нийлбэр нь " << niilber << endl;
    return 0;
}`,
        input: '20251129',
      },
      {p: '`break` нь давталтыг шууд зогсооно, `continue` нь энэ удаагийнхыг алгасаад дараагийн рүү шилжинэ.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    // 0 ирэх хүртэл тоо уншаад нийлбэрийг нь ол
    int x;
    long long s = 0;
    while (cin >> x) {
        if (x == 0) break;
        s += x;
    }
    cout << s << endl;
    return 0;
}`,
        input: '5 8 -2 10 0 99',
      },
      {note: 'Нөхцөл нь хэзээ ч худал болохгүй бол давталт дуусахгүй. Тэгвэл программ «Хугацаа хэтэрсэн» болно.'},
      {task: 'Тоо уншаад цифрүүдийг нь урвуу дарааллаар хэвлэ (1234 → 4321).'},
    ],
  },
  {
    id: 'vector',
    title: 'Массив ба vector',
    brief: 'Олон тоо хадгалах, нийлбэр, хамгийн их',
    parts: [
      {p: '`vector<int> a(n)` нь n бүхэл тоо хадгалах жагсаалт. Элементүүд нь `a[0]`, `a[1]`, … `a[n-1]`. Дугаар 0-ээс эхэлдгийг санаарай.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];

    long long s = 0;
    int mx = a[0];
    for (int x : a) {      // a-гийн элемент бүрээр
        s += x;
        mx = max(mx, x);
    }
    cout << "Нийлбэр: " << s << endl;
    cout << "Хамгийн их: " << mx << endl;
    return 0;
}`,
        input: '5\n3 9 -1 7 4',
      },
      {p: '`push_back` нь төгсгөлд нь элемент нэмнэ, `size()` нь хэдэн элементтэйг хэлнэ.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    vector<int> tegsh;
    for (int i = 1; i <= 10; i++)
        if (i % 2 == 0) tegsh.push_back(i);
    cout << tegsh.size() << " тэгш тоо:";
    for (int x : tegsh) cout << " " << x;
    cout << endl;
    return 0;
}`,
      },
      {note: '`a[n]` гэж хязгаараас гарвал программ гэнэт зогсох эсвэл буруу утга гаргана.'},
      {task: 'n тоо уншаад дунджаас их тоонууд хэд байгааг ол.'},
    ],
  },
  {
    id: 'string',
    title: 'Тэмдэгт мөр (string)',
    brief: 'Үг унших, урт, тэмдэгт тоолох, урвуулах',
    parts: [
      {p: '`string` нь тэмдэгтүүдийн дараалал. `s.size()` урт нь, `s[i]` i-р тэмдэгт. `cin >> s` нэг үг уншина, `getline(cin, s)` бүтэн мөр уншина.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    string s;
    cin >> s;
    int a_too = 0;
    for (char c : s)
        if (c == 'a') a_too++;
    cout << s.size() << " тэмдэгттэй, " << a_too << " ширхэг a үсэгтэй" << endl;

    string r = s;
    reverse(r.begin(), r.end());
    cout << (r == s ? "палиндром" : "палиндром биш") << endl;
    return 0;
}`,
        input: 'abracadabra',
      },
      {note: 'Монгол үсэг нэг тэмдэгт биш, хэд хэдэн байтаас бүрддэг. Тиймээс бодлогын оролт ихэвчлэн латин үсэгтэй байдаг.'},
      {task: 'Мөр уншаад том үсгүүдийг жижиг болгож хэвлэ (`tolower` функц тусална).'},
    ],
  },
  {
    id: 'func',
    title: 'Функц',
    brief: 'Өөрийн функц бичих, анхны тоо шалгах',
    parts: [
      {p: 'Функц нь нэг ажлыг хийдэг нэртэй код. Нэг зүйлийг олон дахин хийх бол функц болгоод нэрээр нь дуудна. `return` нь хариуг буцаана.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

bool anhnii(int n) {
    if (n < 2) return false;
    for (int d = 2; (long long)d * d <= n; d++)
        if (n % d == 0) return false;
    return true;
}

int main() {
    int n;
    cin >> n;
    for (int i = 1; i <= n; i++)
        if (anhnii(i)) cout << i << " ";
    cout << endl;
    return 0;
}`,
        input: '30',
      },
      {p: '`d * d <= n` хүртэл шалгахад хангалттай: n нь √n-ээс их хоёр тооны үржвэр байж чадахгүй. Ингэснээр их хурдан ажиллана.'},
      {task: '`int ihEh(int a, int b)` гэж хоёр тооны ХИЕХ-ийг (Евклидийн аргаар) олдог функц бичээд ашигла.'},
    ],
  },
  {
    id: 'sort',
    title: 'Эрэмбэлэх, STL',
    brief: 'sort, reverse, min, max, accumulate',
    parts: [
      {p: '`sort(a.begin(), a.end())` нь vector-ийг өсөхөөр эрэмбэлнэ. Буурахаар эрэмбэлэх бол `greater<int>()` нэмнэ.'},
      {
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int &x : a) cin >> x;

    sort(a.begin(), a.end());
    for (int x : a) cout << x << " ";
    cout << endl;

    sort(a.begin(), a.end(), greater<int>());
    for (int x : a) cout << x << " ";
    cout << endl;

    cout << "Нийлбэр: " << accumulate(a.begin(), a.end(), 0LL) << endl;
    cout << "Хамгийн бага: " << *min_element(a.begin(), a.end()) << endl;
    return 0;
}`,
        input: '6\n5 2 9 1 7 3',
      },
      {note: '`sort` нь маш хурдан: сая тоог ч секундэд амжиж эрэмбэлнэ. Өөрөө эрэмбэлэх давталт бичих хэрэггүй.'},
      {task: 'n сурагчийн оноо уншаад эхний гурван хамгийн өндөр оноог хэвлэ.'},
    ],
  },
];

/** A lesson by its id. */
export const lessonOf = (id: string | null) => LESSONS.find((l) => l.id === id);
