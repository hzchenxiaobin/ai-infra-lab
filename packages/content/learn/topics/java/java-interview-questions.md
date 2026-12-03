---
id: "learn:topic:java:java-interview-questions"
type: learn
title: Java 经典面试题（精选版）
tags: [java, interview]
knowledge_points: [java]
updated: 2026-12-03
topic: java
related_problems: []
related_questions: []
---

# Java 经典面试题（精选版）

> 只收录出现率最高的经典题，按板块分类。每题给出「面试可背版」答案。

## 目录

1. [Java 基础](#一java-基础)
2. [集合框架](#二集合框架)
3. [并发编程](#三并发编程)
4. [JVM](#四jvm)
5. [其他经典](#五其他经典)

---

## 一、Java 基础

### 1. == 和 equals 的区别？（必考）
::: details 答案


- **==**：基本类型比较**值**；引用类型比较**地址**（是否同一个对象）。
- **equals**：Object 中默认就是 `==`，但 String、Integer 等重写为比较**内容**。

```java
String a = new String("abc");
String b = new String("abc");
a == b       // false，两个不同对象
a.equals(b)  // true，内容相同
```

**加分**：字符串常量池——`String c = "abc"; String d = "abc"; c == d` 为 true（同一常量池对象）。

:::

### 2. 为什么重写 equals 必须重写 hashCode？
::: details 答案


**契约**：equals 相等 → hashCode 必须相等；反之不要求。

HashMap/HashSet 先用 hashCode 定位桶，再用 equals 判断相等。只重写 equals 不重写 hashCode，两个"相等"的对象会落到**不同的桶**，HashSet 去重失效、HashMap 中取不到刚存的 key——这是必考的"为什么"。

:::

### 3. String 为什么设计成不可变？
::: details 答案


实现：类用 `final` 修饰（不可继承），内部 `byte[]`（Java 9 前是 char[]）用 `final` 且不提供修改方法。

好处（答 3 点即可）：
1. **字符串常量池**得以实现，相同字面量共享一份对象，节省内存；
2. **线程安全**，天然可在多线程间自由共享；
3. **hashCode 可缓存**（String 大量用作 HashMap 的 key）；
4. **安全性**：路径、URL、类名如果是可变的，会被恶意篡改。

:::

### 4. String / StringBuilder / StringBuffer 的区别？
::: details 答案


| | String | StringBuilder | StringBuffer |
|---|---|---|---|
| 可变性 | 不可变 | 可变 | 可变 |
| 线程安全 | 安全（不可变） | 不安全 | **安全（方法加 synchronized）** |
| 性能 | 拼接产生大量临时对象 | 最快 | 较慢 |

**结论**：单线程拼接用 StringBuilder；多线程共享用 StringBuffer；`+` 拼接在循环中会被编译为不断创建新对象，应用 StringBuilder。

:::

### 5. Integer 缓存池的陷阱？（高频）
::: details 答案


自动装箱 `Integer.valueOf()` 对 **-128 ~ 127** 范围返回缓存对象：

```java
Integer a = 127, b = 127;
a == b        // true，同一缓存对象

Integer c = 128, d = 128;
c == d        // false，各自 new 的新对象！
```

**结论**：包装类型比较一律用 `equals`。

:::

### 6. 接口和抽象类的区别？
::: details 答案


| 维度 | 抽象类 | 接口 |
|---|---|---|
| 语义 | is-a（是什么） | has-a capability（能做什么） |
| 继承 | 单继承 | 多实现 |
| 成员变量 | 任意 | 默认 public static final |
| 方法 | 可有具体实现 | Java 8 起有 default/static 方法 |
| 构造器 | 有 | 无 |

**加分**：接口是对行为的抽象，抽象类是对本质的抽象；模板方法模式用抽象类，能力组合用接口。

:::

### 7. Java 异常体系？
::: details 答案


```
Throwable
├── Error（JVM 级错误：OutOfMemoryError、StackOverflowError，不该捕获）
└── Exception
    ├── Checked 异常（编译期强制处理：IOException）
    └── RuntimeException（Unchecked：NPE、数组越界、类转换）
```

**Checked vs Unchecked**：前者是可预期、可恢复的外部问题（文件不存在），强制 try-catch 或声明 throws；后者是程序 bug，不强制处理。

:::

### 8. 什么是反射？有什么用？
::: details 答案


程序在**运行期**动态获取类信息（Class 对象）、构造对象、调用方法、读写字段。

应用：Spring IoC（反射创建 Bean）、MyBatis、JDBC（`Class.forName` 加载驱动）、动态代理、序列化框架。缺点：性能低于直接调用、绕过编译期检查。获取 Class 的三种方式：`类名.class`、`对象.getClass()`、`Class.forName("全限定名")`。

:::

---

## 二、集合框架

### 9. HashMap 底层原理（JDK 1.8）？—— 超高频，必须滚瓜烂熟
::: details 答案


**结构**：数组 + 链表 + 红黑树。

**put 流程**：
1. 计算 hash：`h ^ (h >>> 16)`（扰动函数，让高 16 位参与运算减少冲突）；
2. 定位桶：`(n - 1) & hash`（n 是 2 的幂时等价于取模但更快）；
3. 桶为空直接放入；否则链表**尾插**或红黑树插入；key 相等（hash 相等且 equals）则覆盖；
4. `size > 容量 × 负载因子(默认0.75)` 时扩容为 **2 倍**并 rehash（rehash 时元素要么留在原位，要么移动 oldCap 偏移处）。

**关键数字**：
- 默认容量 16，负载因子 0.75，扩容阈值 12；
- **树化**：链表长度 ≥ 8 **且** 数组长度 ≥ 64（否则选择扩容）；
- **退化**：树节点 ≤ 6 时退回链表。

**高频追问**：
- 为什么容量是 2 的幂？→ `(n-1) & hash` 位运算代替取模，且扩容后 rehash 规律简单；
- 1.7 vs 1.8？→ 1.7 头插（并发扩容可能成环死循环）、只有数组+链表；1.8 尾插 + 红黑树（链表过长时查询从 O(n) → O(log n)）；
- null key？→ 允许一个，放在下标 0 的桶。

:::

### 10. HashMap vs Hashtable vs ConcurrentHashMap？
::: details 答案


| | HashMap | Hashtable | ConcurrentHashMap(1.8) |
|---|---|---|---|
| 线程安全 | 否 | 是（全表锁，废弃级落后） | 是（高效） |
| null | key/value 都可 null | 都不可 | 都不可 |
| 锁粒度 | - | 方法级 synchronized | **CAS + synchronized 锁桶头节点** |

**加分**：ConcurrentHashMap 1.7 用分段锁 Segment（并发度 = 段数），1.8 改为锁单个桶，粒度更细；get 不加锁（volatile 读）。

:::

### 11. ArrayList vs LinkedList？
::: details 答案


| | ArrayList | LinkedList |
|---|---|---|
| 底层 | 动态数组 | 双向链表 |
| 随机访问 | O(1) | O(n) |
| 尾部插入 | 均摊 O(1) | O(1) |
| 中间插入删除 | O(n) 搬移 | O(n) 查找 + O(1) 改指针 |
| 内存 | 连续、缓存友好 | 每节点两个指针开销 |

**注意**：实践中绝大多数场景 ArrayList 更快（缓存局部性），不要背"插删多用 LinkedList"。

:::

### 12. 什么是 fail-fast？
::: details 答案


迭代时检测到结构性修改（modCount 变化）立即抛 `ConcurrentModificationException`。单线程中边遍历边 remove 也会触发；正确姿势：`iterator.remove()` 或 Java 8 的 `removeIf()`；并发场景用 `CopyOnWriteArrayList`。

:::

---

## 三、并发编程

### 13. 创建线程的几种方式？
::: details 答案


1. 继承 Thread、2. 实现 Runnable、3. 实现 Callable（有返回值，配 FutureTask）、4. 线程池提交。
**加分**：本质上只有 `new Thread()` 一种创建方式，其余是任务的不同载体；实际开发禁止裸建线程，一律用线程池。

:::

### 14. synchronized 的原理与锁升级 —— 必考
::: details 答案


**三种用法**：实例方法（锁 this）、静态方法（锁 Class 对象）、同步代码块（锁指定对象）。

**原理**：字节码层面是 `monitorenter/monitorexit`（代码块）或 ACC_SYNCHRONIZED 标志（方法），依赖对象头的 Monitor。

**锁升级（JDK 1.6 优化，重点背）**：

```
无锁 → 偏向锁 → 轻量级锁 → 重量级锁（只升不降）
```

- **偏向锁**：只有一个线程反复获取，对象头记录线程 ID，近乎零成本；
- **轻量级锁**：出现竞争，CAS 自旋等待；
- **重量级锁**：自旋失败/竞争激烈，膨胀为操作系统互斥量，涉及用户态/内核态切换。

**加分**：synchronized 是可重入的；JDK 15 起默认废弃偏向锁。

:::

### 15. volatile 的作用？
::: details 答案


三个特性两个保证：
1. **可见性**：写操作立即刷回主存，其他线程读取时强制从主存读（MESI 缓存一致性协议）；
2. **禁止指令重排**：通过内存屏障；
3. **不保证原子性**：`i++` 依然是读-改-写三步，volatile 挡不住——这是最经典的陷阱追问。

**典型应用**：DCL 双重检查锁单例中，实例字段必须 volatile（防止"分配内存→初始化→赋值引用"被重排后，其他线程拿到未初始化完的半成品对象）。

:::

### 16. 线程池核心参数与执行流程 —— 超高频必背
::: details 答案


**ThreadPoolExecutor 七大参数**：

```java
new ThreadPoolExecutor(
    corePoolSize,      // 核心线程数
    maximumPoolSize,   // 最大线程数
    keepAliveTime, unit, // 非核心线程空闲存活时间
    workQueue,         // 任务队列（阻塞队列）
    threadFactory,     // 线程工厂
    handler            // 拒绝策略
);
```

**执行顺序（三步曲）**：核心线程未满 → 创建核心线程；满了 → 入队列；队列也满 → 创建非核心线程；到最大线程数 → **执行拒绝策略**。

**四种拒绝策略**：AbortPolicy（抛异常，默认）、CallerRunsPolicy（提交任务的线程自己执行，起到反压）、DiscardPolicy（静默丢弃）、DiscardOldestPolicy（丢弃队首最老任务）。

**为什么不建议用 Executors 快捷工厂（阿里规约）**：
- `FixedThreadPool / SingleThreadExecutor`：无界 LinkedBlockingQueue，任务堆积 → **OOM**；
- `CachedThreadPool`：最大线程数 Integer.MAX_VALUE → 无限建线程。

**线程数怎么定**：CPU 密集型 = 核数 + 1；IO 密集型 = 2 × 核数（或 核数 × (1 + 等待时间/计算时间)）。

:::

### 17. ThreadLocal 原理与内存泄漏？
::: details 答案


**原理**：每个 Thread 内部有一个 ThreadLocalMap，key 是 ThreadLocal 实例（**弱引用**），value 是存的值。线程访问自己的 map，互不干扰，实现线程隔离。

**内存泄漏链条（必考）**：
ThreadLocal 外部无强引用 → 被 GC 回收 → map 中 key 变 null → value 无法访问却仍被 Entry 引用 → 线程（尤其线程池）长期存活 → **value 永久泄漏**。

**解法**：用完必须 `threadLocal.remove()`（try-finally 中）。
**加分**：key 设计成弱引用正是为了缓解泄漏（让 null key 可被发现清理），弱引用本身不是泄漏的原因。

:::

### 18. CAS 是什么？ABA 问题？
::: details 答案


**CAS（Compare And Swap）**：三个操作数——内存值 V、预期值 A、新值 B，仅当 V == A 时把 V 更新为 B，否则失败重试。由 CPU 指令（cmpxchg）保证原子性，是 `AtomicXxx` 和锁实现的底层。Java 中通过 Unsafe 类调用。

**优点**：无阻塞、乐观并发。**缺点**：
1. 自旋失败时 CPU 空转；
2. 一次只能保证一个变量的原子性；
3. **ABA 问题**：值从 A 改成 B 又改回 A，CAS 检测不到中间变化。解决：`AtomicStampedReference`（版本号戳）。

:::

---

## 四、JVM

### 19. JVM 运行时内存区域？—— 必考
::: details 答案


```
线程私有（随线程生灭）：
├── 程序计数器：记录当前字节码行号（唯一不会 OOM 的区域）
├── 虚拟机栈：栈帧（局部变量表、操作数栈），过深抛 StackOverflowError
└── 本地方法栈：服务 native 方法

线程共享：
├── 堆：对象实例和数组，GC 主战场（新生代 Eden:S0:S1=8:1:1 + 老年代）
└── 方法区：类元信息、运行时常量池、静态变量
    （JDK 8 前用永久代实现，JDK 8 起 Metaspace 元空间，使用本地内存）
```

:::

### 20. 如何判断对象可以被回收？
::: details 答案


- **引用计数法**：简单高效但**循环引用**无法处理，Java 不采用；
- **可达性分析（Java 采用）**：从 GC Roots（栈帧局部变量、静态变量、常量、JNI 引用）出发，不可达即可回收。

**四种引用**：强引用（不回收）；软引用（内存不足才回收，适合缓存）；弱引用（下次 GC 必回收，ThreadLocalMap 的 key）；虚引用（仅用于回收通知）。

:::

### 21. 垃圾回收算法与常见回收器？
::: details 答案


**三个基础算法**：
- 标记-清除：简单但有**碎片**；
- 复制：无碎片但浪费一半空间 → 用于**新生代**（Eden+S0+S1，只浪费 10%）；
- 标记-整理：无碎片 → 用于**老年代**。

**分代收集**：新生代 Minor GC 频繁存活率低用复制；对象年龄达 15（对象头 4 bit）晋升老年代；大对象直接进老年代。

**常见回收器**：
- **CMS**（1.14 废弃）：并发标记清除，低停顿，但标记-清除有碎片、并发失败退化为 Serial Old；
- **G1**（JDK 9 默认）：把堆划成等大 Region，可预测停顿目标（-XX:MaxGCPauseMillis），整体标记-整理无碎片；
- **ZGC**：着色指针 + 读屏障，停顿 < 1ms，了解即可。

:::

### 22. 类加载过程与双亲委派？—— 必考
::: details 答案


**类加载五阶段**：加载 → 验证 → 准备（静态变量分配内存设**零值**）→ 解析（符号引用转直接引用）→ 初始化（执行静态变量赋值和 static 块，即 `<clinit>`）。

**双亲委派模型**：收到类加载请求，**先委托父加载器**完成（App → Ext/Platform → Bootstrap），父加载器无法加载才自己加载。

**两个作用**：
1. **安全**：防止核心类被篡改——自己写 `java.lang.String` 也不会被加载（Bootstrap 只认 JDK 内的）；
2. **避免重复加载**：同一个类只加载一次，保证类的唯一性。

**加分**：可以打破——SPI 的线程上下文类加载器（加载厂商驱动实现）、Tomcat 为应用隔离自定义加载器（先自己加载）。

:::

---

## 五、其他经典

### 23. JDK 动态代理 vs CGLIB？
::: details 答案


- **JDK 动态代理**：基于**接口**，运行时用反射生成实现相同接口的代理类（`Proxy.newProxyInstance` + `InvocationHandler`）；目标类必须实现接口；
- **CGLIB**：基于**继承**，生成目标类的子类并重写非 final 方法（底层 ASM 字节码框架）；无接口也能代理，但不能代理 final 类/方法。

**应用**：Spring AOP 默认策略——有接口走 JDK 动态代理，无接口走 CGLIB（Spring Boot 2.x 默认全用 CGLIB）。

:::

### 24. Java 8 新特性？
::: details 答案


- **Lambda 表达式**与函数式接口（@FunctionalInterface）；
- **Stream API**：声明式集合处理（filter/map/collect），惰性求值；
- **Optional**：优雅处理 null，避免 NPE；
- 接口 **default / static 方法**；
- **新的时间日期 API**（java.time，线程安全，替代 Date/Calendar）；
- HashMap 底层引入红黑树、Metaspace 取代永久代。

:::

### 25. 深拷贝和浅拷贝？
::: details 答案


- 浅拷贝：复制对象本身，引用类型成员只复制引用（`Object.clone()` 默认就是浅拷贝）；
- 深拷贝：引用成员也递归复制。实现：重写 clone 逐层克隆、序列化反序列化（最省事）、手写拷贝构造。

:::

---

## 附：必背 Top 5（时间极紧就背这些）

1. **HashMap 原理**（第 9 题）——put 流程、扩容、树化条件
2. **线程池**（第 16 题）——七大参数、执行顺序、拒绝策略
3. **synchronized + volatile**（第 14、15 题）——锁升级、三大特性
4. **JVM 内存结构 + GC**（第 19-21 题）
5. **== / equals / hashCode**（第 1、2 题）
