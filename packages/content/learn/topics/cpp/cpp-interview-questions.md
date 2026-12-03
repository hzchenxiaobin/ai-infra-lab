---
id: "learn:topic:cpp:cpp-interview-questions"
type: learn
title: C++ 面试题整理
tags: [cpp, interview]
knowledge_points: [cpp]
updated: 2026-12-03
topic: cpp
related_problems: []
related_questions: []
---

# C++ 面试题整理

> 面向校招/社招 C++ 后台与通用开发岗，按主题分类。每题给出「面试可背版」答案，重点题附代码。

## 目录

1. [基础语法与关键字](#一基础语法与关键字)
2. [内存管理](#二内存管理)
3. [面向对象](#三面向对象)
4. [C++11/14/17/20 新特性](#四c11141720-新特性)
5. [STL](#五stl)
6. [模板与泛型](#六模板与泛型)
7. [多线程与并发](#七多线程与并发)
8. [编译链接与底层](#八编译链接与底层)
9. [高频手撕代码题](#九高频手撕代码题)
10. [面试快答速查表](#十面试快答速查表)

---

## 一、基础语法与关键字

### 1. 指针和引用的区别？
::: details 答案

| 维度 | 指针 | 引用 |
|---|---|---|
| 本质 | 存地址的变量 | 别名（底层常以指针实现，但语义不同） |
| 初始化 | 可以不初始化 | 必须初始化且绑定后不能更换目标 |
| 可否为空 | 可以（nullptr） | 不存在空引用 |
| 重新指向 | 可以 | 不可以 |
| 多级 | 有多级指针 `T**` | 没有"引用的引用" |
| sizeof | 指针本身大小（64 位为 8） | 被引用对象的大小 |
| 算术 | 支持 p++ 等指针运算 | 不支持 |

**加分点**：引用在汇编层面通常和指针一样，但语义上更安全；函数传参时引用不能为空，省去判空；`vector<bool>` 的 `operator[]` 返回的也不是真正的 bool 引用。

:::

### 2. const 关键字有哪些用法？
::: details 答案

- 修饰局部/全局变量：只读，必须初始化。
- 修饰指针——区分**顶层 const**（指针本身不可变）和**底层 const**（所指对象不可变）：
  ```cpp
  const int* p1;        // 底层const：所指内容不可改，指针可改
  int* const p2 = &a;   // 顶层const：指针不可改，内容可改
  const int* const p3 = &a; // 都不可改
  ```
- 修饰函数参数：`void f(const std::string& s)` 避免拷贝且防止修改，是最常见的用法。
- 修饰返回值：防止对返回的临时值赋值。
- 修饰成员函数：`int get() const;` 表示该函数不修改成员（this 变为 `const T*`）。const 对象只能调用 const 成员函数。
- **加分点**：const 成员函数中想修改某个成员可用 `mutable`（如缓存、互斥量）；const 与重载构成函数重载。

:::

### 3. static 关键字的四种用法？
::: details 答案

1. **修饰局部变量**：存储期从栈变为静态存储区，只初始化一次，函数退出后仍存在；C++11 保证其初始化是线程安全的。
2. **修饰全局变量/函数**：改变链接属性为内部链接（仅当前编译文件可见），避免命名冲突。
3. **修饰类成员变量**：被所有对象共享，不属于任何对象，需类外定义（C++17 可用 `inline static` 类内定义）。
4. **修饰类成员函数**：没有 this 指针，只能访问静态成员，不能是 virtual。

:::

### 4. C++ 内存分区？
::: details 答案

| 区域 | 存放内容 | 管理者 |
|---|---|---|
| 代码区（.text） | 机器指令 | 操作系统，只读 |
| 常量区（.rodata） | 字符串字面量、const 全局变量 | 程序，只读 |
| 全局/静态区（.bss/.data） | 全局变量、静态变量（未初始化在 .bss） | 程序 |
| 堆 | new/malloc 动态分配 | 程序员手动管理 |
| 栈 | 局部变量、函数参数、返回地址 | 编译器自动管理，方向向下生长 |

**追问**：栈默认大小一般 1~8MB（Linux 可用 `ulimit -s` 查看）；堆受限于虚拟内存。

:::

### 5. new/delete 和 malloc/free 的区别？
::: details 答案

| 维度 | new/delete | malloc/free |
|---|---|---|
| 类型 | C++ 运算符，可重载 | C 库函数 |
| 构造/析构 | 自动调用 | 不调用 |
| 类型安全 | 返回具体类型指针 | 返回 `void*` 需强转 |
| 失败 | 抛 `std::bad_alloc` | 返回 NULL |
| 大小计算 | 编译器自动算 | 需手动传字节数 |
| 数组 | `new T[n]` / `delete[]` 配对 | 手动计算总大小 |

**追问**：`delete` 和 `delete[]` 混用的后果——对类类型会只析构第一个元素（UB）；new 的过程 = operator new 分配内存 + 调用构造函数（placement new 可以在已有内存上构造）。

:::

### 6. 深拷贝与浅拷贝？
::: details 答案

- **浅拷贝**：逐位复制成员，指针成员只复制地址，两个对象共享同一块堆内存，析构时 double free。
- **深拷贝**：为指针成员重新分配内存并复制内容。
- 编译器默认生成的拷贝构造/赋值是浅拷贝；管理资源时必须遵循 **三/五法则**（见面向对象部分）。

:::

### 7. struct 和 class 的区别？
::: details 答案

唯一区别：默认访问权限和默认继承方式，struct 是 public，class 是 private。其余完全相同。C 中 struct 只是数据的聚合，不能有成员函数。

:::

### 8. 重载、重写（覆盖）、隐藏的区别？
::: details 答案

| 概念 | 发生位置 | 条件 | 联编 |
|---|---|---|---|
| 重载 overload | 同一作用域 | 函数名相同、参数不同 | 编译期静态 |
| 重写 override | 派生类对基类 | 函数名/参数/常量性全同 + 虚函数 | 运行期动态 |
| 隐藏 hiding | 派生类对基类 | 同名即隐藏（参数不同也算） | 编译期静态 |

**追问**：重写建议加 `override` 关键字让编译器检查；基类同名函数即使不是虚函数也会被派生类同名函数隐藏，可用 `using Base::f;` 引入。

:::

### 9. explicit 关键字的作用？
::: details 答案

禁止构造函数的隐式类型转换：

```cpp
class A {
public:
    explicit A(int x) {}
};
void f(A a);
f(10);      // 编译错误：不允许隐式转换
f(A(10));   // OK
```

单参数构造函数和可从单参数调用的多参构造（C++11 起 explicit 也适用）建议都加 explicit，避免意外的隐式转换 bug。

:::

### 10. volatile / mutable / final 各是什么？
::: details 答案

- **volatile**：告诉编译器该变量随时可能被外部（其他线程、信号处理、硬件 MMIO）改变，禁止优化读取，每次都从内存读。**不保证线程安全**，不是原子操作（这是高频陷阱题）。
- **mutable**：允许在 const 成员函数中修改该成员，典型用途：缓存计算结果、`std::mutex`、延迟初始化。
- **final**：修饰类禁止被继承；修饰虚函数禁止被进一步重写。

:::

### 11. #define 和 const/inline 的区别？宏的缺点？
::: details 答案

- 宏是预处理阶段的文本替换：无类型检查、不进入符号表难调试、有优先级和副作用陷阱（如 `#define SQ(x) x*x` 传 `a+1` 出错）。
- const 常量有类型、有作用域、可调试。
- inline 函数有类型检查、可单步调试；inline 只是向编译器的建议，现代编译器会自行内联甚至内联未标记的函数（以及生成未内联的副本，故 inline 更多是 ODR 允许多定义的链接语义）。

:::

---

## 二、内存管理

### 12. 什么是 RAII？
::: details 答案

**Resource Acquisition Is Initialization**：把资源（内存、文件、锁、连接）的生命周期绑定到对象生命周期——构造时获取、析构时释放。核心是利用 **栈对象析构的确定性**（离开作用域必然执行）保证异常安全。

```cpp
void f() {
    std::lock_guard<std::mutex> lk(mtx);  // 构造时加锁
    do_work();                            // 抛异常也会解锁
}                                         // 析构时自动解锁
```

智能指针、lock_guard、fstream 都是 RAII 的应用。**这是 C++ 区别于 GC 语言的核心思想，面试必考。**

:::

### 13. 智能指针详解：unique_ptr / shared_ptr / weak_ptr
::: details 答案

**unique_ptr —— 独占所有权**
- 不可拷贝，只能移动；零开销抽象（大小 = 裸指针，无引用计数）。
- 默认析构 `delete`，可自定义删除器（不影响类型，与 shared_ptr 不同）。
- C++14 起用 `std::make_unique<T>(args...)`。

**shared_ptr —— 共享所有权**
- 控制块中维护**强引用计数（shared_count）和弱引用计数（weak_count）**，引用计数增减是原子操作。
- 拷贝 +1，析构 -1，减到 0 释放对象；weak_count 也为 0 才释放控制块。
- `make_shared` 优势：一次分配同时放对象和控制块（缓存友好、异常安全）；劣势：对象和控制块同块内存，只要有 weak_ptr 活着，整块内存都无法归还。

**weak_ptr —— 弱引用，不增加强计数**
- 解决 shared_ptr **循环引用**导致内存泄漏的问题；
- 使用前必须 `lock()` 提升为 shared_ptr 检查对象是否存活。

**循环引用示例（必背）**：

```cpp
struct B;
struct A { std::shared_ptr<B> b; ~A() { puts("~A"); } };
struct B { std::weak_ptr<A>   a; ~B() { puts("~B"); } };  // 改成weak打破循环

auto a = std::make_shared<A>();
auto b = std::make_shared<B>();
a->b = b; b->a = a;
// 若 B 中也是 shared_ptr<A>：出作用域后 a、b 计数各为 1，永不析构 → 泄漏
```

:::

### 14. shared_ptr 是线程安全的吗？
::: details 答案

分三层回答（体现深度）：
1. **引用计数是原子的**：多个线程同时拷贝/析构不同的 shared_ptr 副本（指向同一对象）是安全的。
2. **同一个 shared_ptr 对象**被多线程读写（如一个线程 reset、另一个读它）不安全，需要加锁或用 `std::atomic<std::shared_ptr<T>>`（C++20）。
3. **所指对象本身**的访问互不保护，需要额外同步。

:::

### 15. 内存泄漏的常见原因和排查方法？
::: details 答案

原因：new 后忘记 delete、异常路径跳过释放、shared_ptr 循环引用、基类析构非虚导致派生部分未释放。
排查：
- 工具：Valgrind（memcheck）、AddressSanitizer（`-fsanitize=address`，快、推荐）、Windows CRT 调试堆、Visual Leak Detector；
- 代码层面：用智能指针/容器替代裸 new，RAII 封装。
预防性检测：重载 operator new 记录分配点、定期检查进程 RSS 走势。

:::

### 16. 什么是内存泄漏的"隐形"形式？
::: details 答案

- 逻辑泄漏：容器越积越大不清理（如无淘汰的 cache）；
- 循环引用（见上）；
- 虚析构缺失导致派生类成员泄漏；
- 句柄类资源未关（fd、socket 本质也是泄漏）。

:::

### 17. 内存对齐与大小端？
::: details 答案

- **对齐**：成员按自身对齐数放置，结构体大小是最大对齐数的整数倍；目的是 CPU 高效读取、原子性保证。`alignof(T)` / `alignas(N)`；空类 sizeof 为 1（保证不同对象地址不同），含虚函数的空类为 8（vptr，64 位）。
- **大小端**：小端低字节在低地址（x86、多数 ARM 配置默认），大端反之（网络字节序是大端）。检测：

```cpp
int x = 1;
bool little = (*reinterpret_cast<char*>(&x) == 1);
// 或 C++20: std::endian::native == std::endian::little
```

:::

---

## 三、面向对象

### 18. 封装、继承、多态分别是什么？
::: details 答案

- **封装**：数据与操作绑定，隐藏实现细节，通过访问控制（public/protected/private）暴露接口。
- **继承**：代码复用 + 建模 is-a 关系；组合优先于继承。
- **多态**：同一接口不同行为。
  - 编译期多态：函数重载、模板；
  - 运行期多态：虚函数 + 基类指针/引用，依赖动态绑定。

:::

### 19. 虚函数机制（vtable / vptr）——必考
::: details 答案

- 每个**含虚函数的类**有一张虚函数表（vtable），表中存该类各虚函数的实际地址；编译期生成，通常放在只读数据段。
- 每个对象里有一个 **vptr**，指向所属类的 vtable，构造时被设置为当前类的表。
- 虚调用 `p->f()` 的过程：取对象 vptr → 查表得到函数地址 → 间接调用。因此虚调用比普通调用多一次内存间接（现代 CPU 分支预测良好，开销一般可忽略，但难以内联）。
- 单继承下派生类 vtable 中被重写的槽位替换为新地址；未重写的沿用基类。多继承下对象内可能有多个 vptr。

:::

### 20. 为什么基类析构函数要声明为 virtual？
::: details 答案

通过基类指针 `delete` 派生类对象时：
- 基类析构为虚 → 动态绑定，先调用派生类析构再调用基类析构，正确释放。
- 不为虚 → 静态绑定，只执行基类析构，派生类部分（包括其成员的资源）不释放 → **内存泄漏 + 未定义行为**。

**准则**：作为多态基类的类，析构函数要么是 public virtual，要么是 protected non-virtual（不允许通过基类指针删除时）。

:::

### 21. 构造函数/析构函数里能调用虚函数吗？
::: details 答案

语法上可以，但**不会发生多态**：
- 构造派生类对象时，先构造基类子对象，此时 vptr 指向**基类**的 vtable，调用的虚函数解析为基类版本（若基类中是纯虚还会出错）。
- 析构时同理，进入基类析构后派生类部分已销毁，调用派生类版本函数会访问已销毁的成员，故编译器把调用限制在当前层。
- 结论：构造/析构中调用虚函数是静态绑定到"当前正在构造/析构的这个类"。

:::

### 22. 构造函数可以是虚函数吗？为什么？
::: details 答案

不能。虚函数机制依赖 vptr，而 vptr 在构造过程中才被逐步设置好；对象还没创建就没有 vptr 可用，逻辑上矛盾。虚函数的目的是"在不知道具体类型时执行正确行为"，而构造时恰恰必须知道具体类型。

:::

### 23. 纯虚函数与抽象类？
::: details 答案

- `virtual void f() = 0;` 纯虚函数使类成为**抽象类**，不能实例化对象。
- 用途：定义接口（如仅含纯虚函数的接口类）、强制派生类实现某行为。
- 纯虚函数也可以有定义体（派生类可 `Base::f()` 调用），析构函数常写成 `virtual ~Base() = 0;` 并给出定义（基类析构总要被调用）。

:::

### 24. 构造和析构的顺序？
::: details 答案

构造：**虚基类 → 基类（声明顺序）→ 成员（类内声明顺序，与初始化列表书写顺序无关）→ 自身构造函数体**。
析构：完全相反：**自身析构体 → 按声明逆序析构成员 → 基类 → 虚基类**。

追问陷阱："初始化列表顺序"不影响实际顺序，实际按成员**声明顺序**——若初始化列表用后面的成员初始化前面的成员，会读到未初始化的值。

:::

### 25. 多重继承、菱形继承与虚继承？
::: details 答案

- **菱形继承**：`B、C` 都继承 `A`，`D` 同时继承 `B、C` → D 中含有**两份 A**，访问 `A` 成员出现二义性。
- **虚继承**：`class B : virtual public A` 让 B、C 共享同一份 A 子对象，D 中只有一份 A。
- 代价：虚基类通过虚基表/指针偏移访问，对象变大、访问多一次间接、构造顺序特殊（最派生类负责初始化虚基类）。
- 工程建议：优先单继承 + 多接口（纯虚基类），避免数据层面的菱形。

:::

### 26. 三法则 / 五法则 / 零法则 —— 必考
::: details 答案

- **三法则**：若类需要自定义 **析构函数、拷贝构造、拷贝赋值** 之一，通常三个都需要（说明类在管理资源）。
- **五法则（C++11）**：再加上 **移动构造、移动赋值**。
- **零法则**：能用 `std::string`、`std::vector`、智能指针等 RAII 组件管理资源时，让编译器默认生成的五个函数全部正确，不手写任何。
- 注意：声明了拷贝操作或析构会**抑制移动操作的自动生成**（得到拷贝版本）；声明了移动操作会抑制拷贝。用 `= default` / `= delete` 显式表达意图。

:::

### 27. 拷贝构造 vs 移动构造？
::: details 答案

```cpp
Widget(const Widget& other);   // 拷贝：深复制资源
Widget(Widget&& other) noexcept; // 移动：窃取资源，other 置为"有效但未指定"状态
```

- `std::move` 本身不移动任何东西，只是**把左值转换成右值引用**（static_cast），从而选择移动重载。
- 移动构造/赋值应标记 **noexcept**：`std::vector` 扩容时用 `std::move_if_noexcept`，只有 noexcept 的移动才敢用（否则拷贝，保证异常安全）——这是高频追问。
- 移动后源对象必须仍可析构（常见做法：指针置 nullptr）。

:::

### 28. 左值 / 右值 / 将亡值，万能引用与引用折叠？
::: details 答案

- **左值**：有名字、可取地址；**右值**：字面量、临时对象、函数按值返回（纯右值），以及被 move 的表达式（将亡值 xvalue）。
- `T&&` 在**模板推导/auto** 中是万能引用（forwarding reference），既能绑定左值也能绑定右值：
  - 传左值 Widget& → 推导 T = Widget&，`T&&` 折叠为 `Widget&`；
  - 传右值 Widget → T = Widget，`T&&` 就是 `Widget&&`。
- **引用折叠规则**：`& &`、`& &&`、`&& &` 都折成 `&`，只有 `&& &&` 是 `&&`。
- `std::forward<T>(arg)` 按模板参数 T 恢复值类别，实现**完美转发**。

:::

### 29. 什么是多态的实际开销？何时不用虚函数？
::: details 答案

开销：每对象一个 vptr（内存）、每次虚调用一次间接寻址（不可内联、可能 icache/分支预测影响）。替代方案：CRTP（静态多态）、`std::variant + visit`、函数指针/`std::function`、模板参数。高频场景（如数值计算内核）推荐 CRTP 或模板。

:::

---

## 四、C++11/14/17/20 新特性

### 30. C++11 主要新特性列举（面试背诵版）
::: details 答案

- **语言**：auto、decltype、范围 for、右值引用与移动语义、lambda、nullptr、constexpr 函数、override/final、委托构造、继承构造、`= default / = delete`、初始化列表 `{}`、统一初始化、可变参数模板、别名模板、枚举类（enum class）、long long、静态断言 static_assert、线程局部存储 thread_local。
- **库**：智能指针、std::thread 及并发库、std::function/std::bind、unordered 容器、std::array/forward_list/tuple、std::move/forward、chrono、regex、atomic。

:::

### 31. auto 和 decltype 的区别？
::: details 答案

- `auto` 按初始化表达式**推导类型并丢弃引用/顶层 const**（想保留用 `auto&`、`const auto&`、`decltype(auto)`）。
- `decltype(expr)` **不求值**，只取表达式的声明类型，保留引用和 const：`decltype(x)`（x 为变量名时）得到 x 的类型；`decltype((x))` 得到 `int&`（双括号是左值表达式）。
- C++14 `decltype(auto)` 用于返回类型推导时保留值类别。

:::

### 32. lambda 表达式详解
::: details 答案

```cpp
auto f = [x, &y](int z) -> int { return x + y + z; };
//       [捕获] (参数) -> 返回 {体}
```

- **捕获方式**：`[x]` 值捕获（拷贝进闭包）、`[&y]` 引用捕获、`[=]`/`[&]` 全捕、`[=, &y]` 混合、`[this]` 捕获 this 指针（成员访问实际经由指针，`[*this]` C++17 按值拷贝整个对象）。
- lambda 是**编译器生成的匿名仿函数类**的对象，捕获的变量是它的成员。
- **陷阱**：引用捕获局部变量后 lambda 生命周期更长 → 悬垂引用；`mutable` 允许修改值捕获的副本。
- 无捕获的 lambda 可转换为函数指针；C++14 泛型 lambda `[](auto x)`；C++20 模板参数 lambda。

:::

### 33. nullptr 和 NULL 的区别？
::: details 答案

NULL 在 C++ 中通常是 `0`（整数），导致重载歧义：`f(int)` 与 `f(char*)` 传 NULL 调用 int 版本。nullptr 类型是 `std::nullptr_t`，只能转换成指针类型，解决歧义且类型安全。

:::

### 34. C++14/17/20 各说几个特性？
::: details 答案

- **C++14**：泛型 lambda、`auto` 返回类型推导、`make_unique`、变量模板、`[[deprecated]]`、二进制字面量。
- **C++17**：结构化绑定 `auto [k, v]`、`if constexpr`、`std::optional/variant/any/string_view`、fold 表达式、内联变量、CTAD 类模板实参推导、`std::scoped_lock`、并行算法。
- **C++20（4 大件）**：**concepts**（约束模板）、**ranges**、**coroutines**（co_await/co_yield/co_return）、**modules**；另有三路比较 `<=>`、`std::format`、`std::span`、指定初始化器、constexpr 大幅扩展、`std::jthread`。

:::

### 35. constexpr 和 const 的区别？
::: details 答案

- const：承诺"运行期不再修改"，初始值可以运行期才知道。
- constexpr：承诺"编译期常量/可在编译期求值"，可用于数组大小、模板参数、`std::array` 维度等必须编译期确定的场合。C++11 的 constexpr 函数体受限，C++14 起可写循环和局部变量，能力大幅增强。

:::

---

## 五、STL

### 36. vector 的扩容机制 —— 必考
::: details 答案

- `push_back` 时若 `size == capacity`：申请更大内存（**GCC 按 2 倍增长，MSVC 按 1.5 倍**）→ 搬迁旧元素（有 noexcept 移动则移动否则拷贝）→ 释放旧内存。
- **扩容导致所有迭代器/指针/引用失效**。
- `reserve(n)` 预分配避免反复扩容（可预估大小时性能优化点）；`resize(n)` 改变 size 并值初始化。
- 时间复杂度：均摊 O(1)；为什么倍数增长而不是每次加固定值：均摊常数，几何级数。

:::

### 37. vector / list / deque 的对比与选择？
::: details 答案

| 维度 | vector | list | deque |
|---|---|---|---|
| 底层 | 动态数组 | 双向链表 | 分段连续（中控map+缓冲区） |
| 随机访问 | O(1) | O(n) | O(1) |
| 头/中插入 | O(n) | O(1)（有位置） | 头尾 O(1) |
| 缓存友好 | 最好 | 最差 | 较好 |
| 迭代器失效 | 扩容全失效 | 只有被删元素失效 | 插入两端时指向内容的迭代器仍有效但位置变 |

选择：默认 vector；频繁中间插删且不需随机访问用 list；栈/队列（头尾操作）用 deque（stack/queue 的默认容器）。

:::

### 38. map 和 unordered_map 的区别与底层？
::: details 答案

| 维度 | map | unordered_map |
|---|---|---|
| 底层 | 红黑树 | 哈希表（拉链法，桶数组+链表/红黑树混合） |
| 有序性 | 按 key 有序 | 无序 |
| 查找 | O(log n) | 平均 O(1)，最坏 O(n)（哈希冲突/被攻击） |
| 迭代器失效 | 删除仅当前失效，插入不失效 | rehash 后失效（但引用和指针仍有效） |
| 要求 | key 可比较（`operator<`） | key 可哈希 + 可相等 |

**红黑树追问**：近似平衡二叉搜索树，最长路径 ≤ 2 倍最短；插入删除 O(log n) 旋转次数少（插入最多 2 次旋转），查找稳定，这是 map/ set 的选择原因。
**哈希冲突**：拉链法；负载因子 = size / bucket_count，超过 `max_load_factor` 触发 rehash（桶数扩为约 2 倍质数）。

:::

### 39. 迭代器失效规则汇总 —— 高频
::: details 答案

- **vector/deque/string**：插入可能引起扩容 → 全失效；删除使被删点及其后的失效（vector 中删除点之后前移）。
- **list**：只有指向被删元素的迭代器失效。
- **map/set**（红黑树）：只有被删元素失效；插入不失效。
- **unordered_map**：rehash 后迭代器失效（引用仍有效）；删除仅当前。
- **正确删除姿势**：

```cpp
// vector 删除所有偶数：错误写法 it = v.erase(it) 循环内 ++it 会跳过
for (auto it = v.begin(); it != v.end(); )
    it = (*it % 2 == 0) ? v.erase(it) : it + 1;

// C++20 直接: std::erase_if(v, [](int x){ return x % 2 == 0; });
```

:::

### 40. push_back 和 emplace_back 的区别？
::: details 答案

push_back 接受已有对象（或临时），emplace_back **原地构造**（完美转发参数到构造函数），省去临时对象的构造与移动/拷贝：

```cpp
std::vector<std::pair<std::string, int>> v;
v.push_back({std::string("abc"), 1}); // 构造临时pair → 移动
v.emplace_back("abc", 1);             // 原地构造，零临时
```

:::

### 41. STL 中你常用的算法？
::: details 答案

排序 `sort`（introsort：快排+堆排+插入排序混合，平均 O(n log n)）、`stable_sort`、`nth_element`；查找 `find`、`binary_search`、`lower_bound/upper_bound`；去重 `unique`（配合 sort + erase）；`accumulate`/`reduce`、`count_if`、`transform`、`copy_if`；`max_element`。C++20 ranges：`views::filter | views::transform` 惰性流水线。

:::

### 42. std::string 的实现了解吗？（SSO）
::: details 答案

- **短字符串优化 SSO**：短字符串（libc++ 约 22 字节、libstdc++ 15 字节）直接存在对象内部，不分配堆；长字符串走堆 + 指针。因此移动 short string 也无收益。
- COW（写时复制）是旧实现，C++11 明确禁止（多线程计数成本 + `operator[]` 需返回可修改引用）。
- `std::string_view`（C++17）：非拥有的字符串切片，零拷贝传参；**陷阱**：不能指向临时字符串（悬垂）。

:::

---

## 六、模板与泛型

### 43. 函数模板和类模板的区别？模板什么时候实例化？
::: details 答案

- 函数模板可**自动推导**实参（发生重载决议时），类模板需显式指定（C++17 CTAD 前）。
- 模板本身不生成代码，**实例化**（用具体类型替换）时才生成；声明在头文件、定义也在头文件（否则分离编译无法实例化，除非显式实例化）。
- 两阶段检查：定义期检查与类型无关的部分，实例化期检查依赖参数的部分。

:::

### 44. 模板特化与偏特化？
::: details 答案

```cpp
template <typename T> struct IsPtr { static constexpr bool v = false; };
template <typename T> struct IsPtr<T*> { static constexpr bool v = true; }; // 偏特化
template <> struct IsPtr<void> { static constexpr bool v = false; };        // 全特化
```

- **全特化**：所有模板参数固定（函数模板也可全特化，但不能偏特化）。
- **偏特化**：部分参数特化或限定形式（如 `T*`、`vector<T, Alloc>`），只支持类模板。
- 匹配优先级：全特化 > 偏特化 > 主模板。

:::

### 45. 什么是 SFINAE？（概念性了解即可）
::: details 答案

Substitution Failure Is Not A Substitution：替换失败不是错误——模板实参替换产生的无效签名只是把它从重载候选中剔除，不报编译错误。C++20 的 concepts 取代大部分 SFINAE：

```cpp
template <std::integral T> T gcd(T a, T b);  // C++20 约束
```

:::

### 46. 可变参数模板与折叠表达式？
::: details 答案

```cpp
template <typename... Args>
auto sum(Args... args) { return (args + ...); }      // C++17 折叠表达式

// C++11 经典递归展开
void print() {}
template <typename T, typename... Rest>
void print(T first, Rest... rest) { std::cout << first; print(rest...); }
```

:::

---

## 七、多线程与并发

### 47. std::thread 基本使用与注意事项？
::: details 答案

```cpp
std::thread t([]{ work(); });
t.join();   // 或 t.detach()
```

- 析构前**必须 join 或 detach**，否则 `std::terminate`。
- detach 危险：线程可能引用已销毁的局部变量 → 悬垂。**优先 join**；管理多个线程用 `std::jthread`（C++20，自动 join + 协作取消 stop_token）。
- 传参默认拷贝；要传引用需 `std::ref`。

:::

### 48. mutex 与锁 —— lock_guard / unique_lock / scoped_lock
::: details 答案

- `std::lock_guard`：构造加锁、析构解锁，**不可解锁再锁**，最轻量，默认首选。
- `std::unique_lock`：可延迟加锁/解锁/转移所有权/配合条件变量，功能多开销略大。
- `std::scoped_lock`（C++17）：**一次锁多个互斥量且用死锁避免算法**（std::lock 等价），替代 lock+adopt 双锁样板。
- 手工 lock/unlock 不好：异常路径忘记解锁 → 死锁。

:::

### 49. condition_variable 怎么用？什么是虚假唤醒？
::: details 答案

```cpp
std::mutex m;
std::condition_variable cv;
bool ready = false;

// 消费者
std::unique_lock<std::mutex> lk(m);
cv.wait(lk, []{ return ready; });   // 谓词版：循环检查条件
// 等价于 while(!ready) cv.wait(lk);

// 生产者
{ std::lock_guard<std::mutex> lk(m); ready = true; }
cv.notify_one();   // (notify不需要持锁，持锁反而延迟唤醒)
```

- **虚假唤醒**：操作系统可能无故唤醒等待者，因此必须用 while/谓词重新检查条件。
- `notify_one` vs `notify_all`：唤醒一个/全部（惊群），多条件变量时常用 all。
- wait 做的事：原子地"解锁 + 睡眠"，被唤醒后重新加锁再返回。

:::

### 50. atomic 和内存序了解吗？
::: details 答案

- `std::atomic<T>`：免锁原子读写，`is_lock_free()` 可查；常见操作 load/store/fetch_add/compare_exchange_weak|strong（CAS 是实现无锁结构的基础）。
- 内存序（简答即可）：
  - `relaxed`：只保证原子性，无顺序约束（计数器）；
  - `acquire`（读端）/ `release`（写端）：建立同步关系——release 写之前的写，对 acquire 读之后可见；
  - `acq_rel`：读写都同步（RMW 操作）；
  - `seq_cst`：默认，全局总顺序，最直观最慢。

:::

### 51. 死锁的条件与避免？
::: details 答案

**四个必要条件**：互斥、持有并等待、不可剥夺、循环等待。
避免手段：
1. 固定全局加锁顺序（按地址排序等）；
2. `std::scoped_lock` / `std::lock` 一次锁多个；
3. `std::timed_mutex` + try_lock_for 超时回退；
4. 减小锁粒度、避免嵌套持锁调用未知代码。

:::

### 52. 经典题：生产者-消费者模型（口述实现）
::: details 答案

要点：`std::mutex` + 两个 condition_variable（非满/非空）+ `queue`；C++17 后直接用 `std::queue`，C++20 可用阻塞队列/信号量 `std::counting_semaphore`。见[手撕部分](#8-生产者-消费者)。

:::

### 53. 线程池的设计要点？（高频系统题）
::: details 答案

- 固定 worker 数 + 任务队列（mutex + cv 阻塞取任务）；
- 任务用 `std::function<void()>` 包装（bind/lambda + packaged_task 支持带返回值）；
- 提交接口返回 `std::future`（packaged_task + get_future）；
- 析构：设置停止标志 + notify_all + join 所有线程；
- 扩展：优先级队列、work stealing、动态扩缩容。

:::

---

## 八、编译链接与底层

### 54. C++ 从源码到可执行文件的过程？
::: details 答案

**预处理**（宏展开、头文件包含、条件编译、去注释，`g++ -E`）→ **编译**（生成汇编，`-S`，做优化、模板实例化）→ **汇编**（生成目标文件 .o，`-c`）→ **链接**（符号解析 + 重定位，合并各 .o 与库）。

:::

### 55. 静态链接与动态链接的区别？
::: details 答案

| 维度 | 静态库 .a/.lib | 动态库 .so/.dll |
|---|---|---|
| 链接时机 | 编译期拷贝进可执行文件 | 运行期加载映射 |
| 体积 | 可执行文件大 | 小，多程序共享一份 |
| 更新 | 需重新编译 | 替换库即可（ABI 兼容时） |
| 加载速度 | 快（无运行期解析） | 略慢（首次符号解析，可 prelink） |
| 依赖 | 无 | 需目标机器存在库（版本地狱） |

:::

### 56. 什么是符号未定义/重复定义？extern "C" 的作用？
::: details 答案

- **undefined reference**：声明了未提供定义（忘链库、模板定义没放头文件）。
- **multiple definition**：头文件里定义了非 inline 的函数/变量被多个编译单元包含。
- `extern "C"`：让 C++ 编译器按 C 的方式（不做 name mangling）导出/查找符号，用于 C/C++ 混合编程：

```cpp
#ifdef __cplusplus
extern "C" {
#endif
void c_api(int x);
#ifdef __cplusplus
}
#endif
```

:::

### 57. inline 的现代含义？头文件守卫与 #pragma once？
::: details 答案

- inline 现代核心语义：**允许在多个翻译单元中重复定义**（链接时合并），是"ODR 豁免"标记；是否内联展开由编译器决定。
- `#pragma once` 非标准但所有主流编译器支持；传统 include guard 靠宏防重复包含。C++20 modules 从根本上替代头文件机制。

:::

---

## 九、高频手撕代码题

### 1. 线程安全的单例模式（必考）
::: details 答案

```cpp
class Singleton {
public:
    static Singleton& instance() {
        static Singleton inst;      // C++11 保证局部静态变量初始化线程安全
        return inst;
    }
    Singleton(const Singleton&) = delete;
    Singleton& operator=(const Singleton&) = delete;
private:
    Singleton() = default;
};
```

要点：Meyers 单例最简；追问"为什么线程安全"→ C++11 标准 §6.7：局部 static 初始化并发调用时等待完成；追问 DCLP → C++11 前需要双重检查锁 + volatile/atomic barrier，现代不必手写。

:::

### 2. 简易 String 类（三/五法则）
::: details 答案

```cpp
class String {
public:
    String(const char* s = "") : data_(new char[strlen(s) + 1]) {
        std::memcpy(data_, s, strlen(s) + 1);
    }
    ~String() { delete[] data_; }

    String(const String& o) : data_(new char[o.size() + 1]) {   // 拷贝构造
        std::memcpy(data_, o.data_, o.size() + 1);
    }
    String& operator=(String o) noexcept {                        // 拷贝赋值：copy-and-swap
        std::swap(data_, o.data_);
        return *this;
    }
    String(String&& o) noexcept : data_(o.data_) { o.data_ = nullptr; }  // 移动构造
    String& operator=(String&& o) noexcept {                      // 移动赋值
        if (this != &o) { delete[] data_; data_ = o.data_; o.data_ = nullptr; }
        return *this;
    }
    size_t size() const { return strlen(data_); }
private:
    char* data_;
};
```

考点：深拷贝、自赋值（copy-and-swap 优雅处理）、移动置空、noexcept。

:::

### 3. 简易 unique_ptr / shared_ptr
::: details 答案

```cpp
template <typename T>
class UniquePtr {
public:
    explicit UniquePtr(T* p = nullptr) : p_(p) {}
    ~UniquePtr() { delete p_; }
    UniquePtr(const UniquePtr&) = delete;
    UniquePtr& operator=(const UniquePtr&) = delete;
    UniquePtr(UniquePtr&& o) noexcept : p_(o.p_) { o.p_ = nullptr; }
    UniquePtr& operator=(UniquePtr&& o) noexcept {
        if (this != &o) { reset(o.release()); }
        return *this;
    }
    T& operator*()  const { return *p_; }
    T* operator->() const { return p_; }
    T* get() const { return p_; }
    T* release() { T* t = p_; p_ = nullptr; return t; }
    void reset(T* p = nullptr) { T* old = p_; p_ = p; delete old; }
    explicit operator bool() const { return p_ != nullptr; }
private:
    T* p_;
};

template <typename T>
void swap(UniquePtr<T>& a, UniquePtr<T>& b) noexcept { std::swap(a.p_, b.p_); } // 需friend
```

shared_ptr 版本核心：增加 `T* ptr_; 控制块（强/弱计数）*`，拷贝 `++count`（原子），析构 `--count == 0` 时 delete。能说清控制块与 weak_ptr 逻辑即可。

:::

### 4. LRU 缓存（高频，哈希 + 双向链表）
::: details 答案

```cpp
class LRUCache {
public:
    explicit LRUCache(size_t cap) : cap_(cap) {}

    int get(int key) {
        auto it = map_.find(key);
        if (it == map_.end()) return -1;
        list_.splice(list_.begin(), list_, it->second);  // 移到头部
        return it->second->second;
    }

    void put(int key, int value) {
        if (auto it = map_.find(key); it != map_.end()) {
            it->second->second = value;
            list_.splice(list_.begin(), list_, it->second);
            return;
        }
        if (list_.size() == cap_) {                        // 淘汰尾部
            map_.erase(list_.back().first);
            list_.pop_back();
        }
        list_.emplace_front(key, value);
        map_[key] = list_.begin();
    }

private:
    size_t cap_;
    std::list<std::pair<int, int>> list_;                        // (key, value)
    std::unordered_map<int, std::list<std::pair<int,int>>::iterator> map_;
};
```

要点：`std::list::splice` 在 O(1) 移动节点且**不使迭代器失效**；get/put 都是 O(1)。

:::

### 5. 线程安全的阻塞队列（生产者-消费者）
::: details 答案

```cpp
template <typename T>
class BlockingQueue {
public:
    void push(T v) {
        { std::lock_guard<std::mutex> lk(m_); q_.push(std::move(v)); }
        cv_.notify_one();
    }
    T pop() {
        std::unique_lock<std::mutex> lk(m_);
        cv_.wait(lk, [&]{ return !q_.empty(); });   // 防虚假唤醒
        T v = std::move(q_.front());
        q_.pop();
        return v;
    }
private:
    std::mutex m_;
    std::condition_variable cv_;
    std::queue<T> q_;
};
```

:::

### 6. 用 std::thread 求和（面试口头常考的并行分治）
::: details 答案

```cpp
long long parallel_sum(const std::vector<int>& v) {
    long long total = 0;
    std::mutex m;
    std::vector<std::thread> ts;
    size_t n = std::thread::hardware_concurrency();
    size_t chunk = (v.size() + n - 1) / n;
    for (size_t i = 0; i < v.size(); i += chunk) {
        size_t end = std::min(i + chunk, v.size());
        ts.emplace_back([&, i, end] {
            long long part = 0;
            for (size_t k = i; k < end; ++k) part += v[k];
            std::lock_guard<std::mutex> lk(m);
            total += part;
        });
    }
    for (auto& t : ts) t.join();
    return total;
}
```

考点：引用捕获注意生命周期（这里 `&` 捕获 v 安全因为 join 在函数内完成）、分块减少锁竞争（先局部求和再加锁一次）。

:::

### 7. 快速排序 / 归并排序 / 二分查找
::: details 答案

必备：手写无递归二分、快排 partition（含随机 pivot 防最坏 O(n²)）：

```cpp
int partition(std::vector<int>& a, int lo, int hi) {
    std::swap(a[lo + rand() % (hi - lo + 1)], a[hi]);  // 随机pivot
    int pivot = a[hi], i = lo - 1;
    for (int j = lo; j < hi; ++j)
        if (a[j] < pivot) std::swap(a[++i], a[j]);
    std::swap(a[i + 1], a[hi]);
    return i + 1;
}
void quicksort(std::vector<int>& a, int lo, int hi) {
    if (lo >= hi) return;
    int p = partition(a, lo, hi);
    quicksort(a, lo, p - 1);
    quicksort(a, p + 1, hi);
}
```

:::

---

## 十、面试快答速查表

| 问题 | 一句话答案 |
|---|---|
| 空类 sizeof？ | 1（保证对象地址唯一）；有虚函数则 8（vptr，64 位） |
| 构造函数能是虚函数吗？ | 不能，vptr 在构造中才建立 |
| 析构函数能是虚函数吗？ | 多态基类必须是，否则经基类指针 delete 泄漏 |
| 引用能是空吗？ | 不能，指针可以 |
| static 局部变量初始化线程安全吗？ | C++11 起保证 |
| shared_ptr 计数是原子的吗？ | 是；但对象本身访问不保证 |
| make_shared 的优劣？ | 一次分配、异常安全；但 weak_ptr 延迟整块内存释放 |
| std::move 做了什么？ | 只是把左值转成右值引用，本身不移动 |
| 移动构造为什么要 noexcept？ | vector 扩容用 move_if_noexcept，非 noexcept 退化为拷贝 |
| vector 扩容策略？ | GCC 2 倍 / MSVC 1.5 倍，扩容后旧迭代器全失效 |
| map vs unordered_map？ | 红黑树 O(log n) 有序 vs 哈希 O(1) 平均无序 |
| 智能指针循环引用怎么破？ | 一方改用 weak_ptr，使用前 lock() |
| lambda 引用捕获的坑？ | lambda 活得比局部变量久 → 悬垂 |
| 虚假唤醒怎么处理？ | wait 用谓词（内部 while 重查条件） |
| 死锁四个必要条件？ | 互斥、持有并等待、不可剥夺、循环等待 |
| new 失败？ | 抛 bad_alloc（new(nothrow) 返回 nullptr） |
| 菱形继承的解法？ | 虚继承（共享虚基类子对象，有大小/性能代价） |
| C++11 局部 static 单例线程安全？ | 是，标准保证（Meyers 单例） |
| 深拷贝浅拷贝默认哪种？ | 编译器生成的是浅拷贝（逐成员） |
| emplace_back 与 push_back？ | 原地构造免临时对象（完美转发到构造函数） |

---

## 附：建议的复习优先级（时间紧张时）

1. **必须滚瓜烂熟**：虚函数机制、智能指针、三/五法则、vector/map 底层、单例模式、LRU
2. **高频**：移动语义与完美转发、lambda、迭代器失效、多线程同步原语、new/malloc
3. **加分**：内存序、SFINAE/concepts、SBO/SSO、CRTP、C++20 特性、无锁编程 CAS
