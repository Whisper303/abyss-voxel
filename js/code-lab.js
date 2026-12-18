/* Global BUBBLE_STAGES */
/* Programming trials for the shallow sorting tablets.

   The compiler lives on the school server (`POST api/compile`). This module
   owns the editor shell, the lesson popup, the optional reference, and the
   replay of the trace the student's own abyss_* helpers print.

   Two algorithm scenarios share the shell:
   - bubble: ABYSS_STEP snapshots, adjacent swaps only.
   - selection: ABYSS_CMP / ABYSS_SWAP events, arbitrary-distance swaps. */
(() => {
  'use strict';

  const FISH=[...BUBBLE_STAGES[1].values];
  const N=FISH.length;
  const MAIN=(body)=>`int main() {\n  int a[10] = {${FISH.join(', ')}};\n\n${body}\n\n  return 0;\n}`;
  const PRINT=`  for (int i = 0; i < 10; i++) cout << a[i] << " ";\n  cout << endl;`;

  /* ---------- bubble-sort scenario ---------- */

  const BUBBLE_PROLOGUE=[
    '#include <iostream>',
    '#include <cstdlib>',
    '#include <utility>',
    'using namespace std;',
    '',
    'void abyss_step(int a[], int n, int j) {',
    '  if (j < 0 || j + 1 >= n) { cout << "ABYSS_BOUNDS " << j << endl; exit(3); }',
    '  static int steps = 0;',
    '  if (++steps > 400) { cout << "ABYSS_TOOMANY" << endl; exit(4); }',
    '  cout << "ABYSS_STEP " << j;',
    '  for (int k = 0; k < n; k++) cout << " " << a[k];',
    '  cout << endl;',
    '}',
  ].join('\n');

  const STAGE1_START=MAIN('  // 第 1 步：打印 10 条鱼');
  const STAGE1_REF=MAIN(PRINT);
  const STAGE2_REF=MAIN(`  abyss_step(a, 10, 0);\n  if (a[0] > a[1]) swap(a[0], a[1]);\n\n${PRINT}`);
  const STAGE3_REF=MAIN(`  for (int j = 0; j < 9; j++) {\n    abyss_step(a, 10, j);\n    if (a[j] > a[j + 1]) swap(a[j], a[j + 1]);\n  }\n\n${PRINT}`);
  const STAGE4_REF=MAIN(`  for (int i = 0; i < 9; i++) {\n    for (int j = 0; j < 9 - i; j++) {\n      abyss_step(a, 10, j);\n      if (a[j] > a[j + 1]) swap(a[j], a[j + 1]);\n    }\n  }\n\n${PRINT}`);
  const STAGE2_FINAL=(()=>{const a=[...FISH];if(a[0]>a[1])[a[0],a[1]]=[a[1],a[0]];return a;})();
  const STAGE3_FINAL=(()=>{const a=[...FISH];for(let j=0;j<9;j++)if(a[j]>a[j+1])[a[j],a[j+1]]=[a[j+1],a[j]];return a;})();

  const BUBBLE_STAGES_4=[
    {
      id:'print',label:'打印鱼群',title:'第 1 步 · 打印鱼群',
      starter:STAGE1_START,reference:STAGE1_REF,
      lesson:{
        title:'第 1 步 · 打印鱼群',
        body:`<p>数组 a 里已经有 10 条鱼，从 10 到 1。先让程序看到它们。</p>
          <p>用 for 循环从 0 到 9，把 a[i] 打印出来，数字之间用空格。</p>
          <pre>for (int i = 0; i &lt; 10; i++) cout &lt;&lt; a[i] &lt;&lt; " ";</pre>
          <p class="lab-modal__note">运行后，输出里应该出现 10 9 8 7 6 5 4 3 2 1。</p>`,
      },
      hints:['用 for 循环：i 从 0 到 9。','循环体里打印 a[i]，数字之间加空格，最后换行。'],
      check:(trace,final)=>{
        if(!final)return {ok:false,message:'最后要打印 10 条鱼。'};
        if(!sameValues(final,FISH))return {ok:false,message:'打印的顺序不对：应该从 a[0] 到 a[9]，也就是 10 到 1。'};
        return {ok:true,steps:[],final,comparisons:0,swaps:0};
      },
    },
    {
      id:'pair',label:'比较前两条',title:'第 2 步 · 比较前两条',
      starter:STAGE1_REF,reference:STAGE2_REF,
      lesson:{
        title:'第 2 步 · 比较前两条',
        body:`<p>现在只处理前两条鱼。先调用编程台的轨迹函数：</p>
          <pre>abyss_step(a, 10, 0);</pre>
          <p>abyss_step 不是你写的，它由编程台预先放在代码最上方（include 下面），你只负责调用。它的完整实现是：</p>
          <pre>void abyss_step(int a[], int n, int j) {
  if (j &lt; 0 || j + 1 &gt;= n) {           // 越界检查
    cout &lt;&lt; "ABYSS_BOUNDS " &lt;&lt; j &lt;&lt; endl;
    exit(3);
  }
  static int steps = 0;
  if (++steps &gt; 400) {                  // 防止死循环
    cout &lt;&lt; "ABYSS_TOOMANY" &lt;&lt; endl;
    exit(4);
  }
  cout &lt;&lt; "ABYSS_STEP " &lt;&lt; j;          // 这次比较的是第 j 对
  for (int k = 0; k &lt; n; k++)
    cout &lt;&lt; " " &lt;&lt; a[k];               // 当前整条鱼群
  cout &lt;&lt; endl;
}</pre>
          <p>它做三件事：检查 j 是否越界；限制总共调用不超过 400 次，防止循环写错时程序卡死；把「这次比较的是哪一对」和整个数组打印成一行 <code>ABYSS_STEP</code>。编程台读取这一行，就知道每次比较后的鱼群状态，动画就是按这些快照回放的。</p>
          <p>如果 a[0] 比 a[1] 大，用 swap 交换它们。只比较这一次，不要在这一步加循环。</p>
          <p class="lab-modal__note">打印鱼群的代码保留在最后；交换之后再打印。左侧「编程台提供的函数」随时可以展开查看 abyss_step 的源码。</p>`,
      },
      hints:['先调用 abyss_step(a, 10, 0);，再写 if。','if 的条件是比较 a[0] 和 a[1]；成立时 swap 这两条鱼。'],
      check:(trace,final)=>{
        if(!final)return {ok:false,message:'最后要打印 10 条鱼。'};
        if(trace.steps.length!==1)return {ok:false,message:`第 2 步只比较前两条，程序应该看到 1 步；现在看到 ${trace.steps.length} 步。`};
        if(trace.steps[0].j!==0)return {ok:false,message:'第 2 步比较的是 a[0] 和 a[1]，所以 abyss_step 的 j 应该是 0。'};
        if(!sameValues(final,STAGE2_FINAL))return {ok:false,message:'交换结果不对：前两条应该是 9, 10。检查比较方向和 swap。'};
        return {ok:true,steps:trace.steps,final,comparisons:1,swaps:1};
      },
    },
    {
      id:'pass',label:'一趟冒泡',title:'第 3 步 · 走完一趟',
      starter:STAGE2_REF,reference:STAGE3_REF,
      lesson:{
        title:'第 3 步 · 走完一趟',
        body:`<p>把上一步的比较重复 9 次：j 从 0 到 8。</p>
          <pre>for (int j = 0; j &lt; 9; j++)</pre>
          <p>每次先 abyss_step(a, 10, j)，再比较 a[j] 和 a[j + 1]；左边大就交换。</p>
          <p class="lab-modal__note">一趟结束，最大的 10 会到末尾。打印鱼群保留。</p>`,
      },
      hints:['用 for 循环包住比较：j 从 0 到 8。','循环体里先 abyss_step(a, 10, j)，再 if (a[j] > a[j + 1]) swap(...)。'],
      check:(trace,final)=>{
        if(!final)return {ok:false,message:'最后要打印 10 条鱼。'};
        if(trace.steps.length!==9)return {ok:false,message:`一趟应该比较 9 次；现在看到 ${trace.steps.length} 次。`};
        if(trace.steps.map((step)=>step.j).join(',')!=='0,1,2,3,4,5,6,7,8')return {ok:false,message:'j 应该从 0 到 8，每次只比较相邻两条。'};
        if(!sameValues(final,STAGE3_FINAL))return {ok:false,message:'这一趟结束后，最大的 10 应该到末尾。检查比较方向和循环范围。'};
        return {ok:true,steps:trace.steps,final,comparisons:9,swaps:9};
      },
    },
    {
      id:'sort',label:'完整排序',title:'第 4 步 · 完整排序',
      starter:STAGE3_REF,reference:STAGE4_REF,
      lesson:{
        title:'第 4 步 · 完整排序',
        body:`<p>把这一趟重复 9 次。第 i 轮之后，末尾 i 条已经排好，所以内层只比较到 9 - i。</p>
          <pre>for (int i = 0; i &lt; 9; i++)
  for (int j = 0; j &lt; 9 - i; j++)</pre>
          <p>循环体还是 abyss_step、比较、交换。运行后鱼群会从小到大排好。</p>`,
      },
      hints:['外面再加一层 for：i 从 0 到 8。','内层 j 的上界改成 9 - i；其余不变。'],
      check:(trace,final)=>analyseBubbleFull(trace,final),
    },
  ];

  /* ---------- selection-sort scenario ---------- */

  const SELECTION_PROLOGUE=[
    '#include <iostream>',
    '#include <cstdlib>',
    '#include <utility>',
    'using namespace std;',
    '',
    'static int abyss_ops = 0;',
    '',
    'void abyss_compare(int a[], int n, int i, int j) {',
    '  (void)a;',
    '  if (i < 0 || j < 0 || i >= n || j >= n) { cout << "ABYSS_BOUNDS " << i << " " << j << endl; exit(3); }',
    '  if (++abyss_ops > 400) { cout << "ABYSS_TOOMANY" << endl; exit(4); }',
    '  cout << "ABYSS_CMP " << i << " " << j << endl;',
    '}',
    '',
    'void abyss_swap(int a[], int n, int i, int j) {',
    '  if (i < 0 || j < 0 || i >= n || j >= n) { cout << "ABYSS_BOUNDS " << i << " " << j << endl; exit(3); }',
    '  if (++abyss_ops > 400) { cout << "ABYSS_TOOMANY" << endl; exit(4); }',
    '  swap(a[i], a[j]);',
    '  cout << "ABYSS_SWAP " << i << " " << j << endl;',
    '}',
  ].join('\n');

  const SEL_PRINT_START=MAIN('  // 第 1 步：打印 10 条鱼');
  const SEL_PRINT_REF=MAIN(PRINT);
  const SEL_SCAN=`  int minIndex = 0;\n  for (int j = 1; j < 10; j++) {\n    if (a[j] < a[minIndex]) minIndex = j;\n    abyss_compare(a, 10, j, minIndex);\n  }`;
  const SEL_SCAN_START=MAIN(`  // 第 2 步：扫描剩下的鱼，找最小值\n\n${PRINT}`);
  const SEL_SCAN_REF=MAIN(`${SEL_SCAN}\n\n${PRINT}`);
  const SEL_SWAP_START=MAIN(`${SEL_SCAN}\n\n  // 第 3 步：把最小的鱼换到第 1 位\n\n${PRINT}`);
  const SEL_SWAP_REF=MAIN(`${SEL_SCAN}\n\n  abyss_swap(a, 10, 0, minIndex);\n\n${PRINT}`);
  const SEL_FULL_START=MAIN(`${SEL_SCAN}\n\n  abyss_swap(a, 10, 0, minIndex);\n\n  // 第 4 步：对剩下的鱼重复扫描和交换\n\n${PRINT}`);
  const SEL_FULL_REF=MAIN(`  for (int i = 0; i < 9; i++) {\n    int minIndex = i;\n    for (int j = i + 1; j < 10; j++) {\n      if (a[j] < a[minIndex]) minIndex = j;\n      abyss_compare(a, 10, j, minIndex);\n    }\n    abyss_swap(a, 10, i, minIndex);\n  }\n\n${PRINT}`);
  const SEL_SWAP_FINAL=(()=>{const a=[...FISH];[a[0],a[9]]=[a[9],a[0]];return a;})();

  const SELECTION_STAGES_4=[
    {
      id:'print',label:'打印鱼群',title:'第 1 步 · 打印鱼群',
      starter:SEL_PRINT_START,reference:SEL_PRINT_REF,
      lesson:{
        title:'第 1 步 · 打印鱼群',
        body:`<p>选择排序的鱼群和冒泡排序一样，是 10 到 1 的 10 条鱼。先打印出来。</p>
          <pre>for (int i = 0; i &lt; 10; i++) cout &lt;&lt; a[i] &lt;&lt; " ";</pre>
          <p class="lab-modal__note">这一步和冒泡排序的第一步相同；后面每一步末尾都要保留这段打印。</p>`,
      },
      hints:['用 for 循环：i 从 0 到 9。','循环体里打印 a[i]，数字之间加空格，最后换行。'],
      check:(events,final)=>{
        if(!final)return {ok:false,message:'最后要打印 10 条鱼。'};
        if(!sameValues(final,FISH))return {ok:false,message:'打印的顺序不对：应该从 a[0] 到 a[9]，也就是 10 到 1。'};
        return {ok:true,events:[],final,comparisons:0,swaps:0};
      },
    },
    {
      id:'scan',label:'扫描找最小',title:'第 2 步 · 扫描找最小',
      starter:SEL_SCAN_START,reference:SEL_SCAN_REF,
      lesson:{
        title:'第 2 步 · 扫描找最小',
        body:`<p>选择排序不是一边比较一边交换。它先看完剩下的鱼，找到最小的那条。</p>
          <p>用 minIndex 记住当前最小值的下标：从 0 开始，j 从 1 到 9；如果 a[j] 更小，就更新 minIndex。</p>
          <pre>int minIndex = 0;
for (int j = 1; j &lt; 10; j++) {
  if (a[j] &lt; a[minIndex]) minIndex = j;
  abyss_compare(a, 10, j, minIndex);
}</pre>
          <p>abyss_compare 和 abyss_swap 也是编程台预先写好的，你只调用：</p>
          <pre>void abyss_compare(int a[], int n, int i, int j) {
  if (i &lt; 0 || j &lt; 0 || i &gt;= n || j &gt;= n) { ... exit(3); }
  if (++abyss_ops &gt; 400) { ... exit(4); }
  cout &lt;&lt; "ABYSS_CMP " &lt;&lt; i &lt;&lt; " " &lt;&lt; j &lt;&lt; endl;
}

void abyss_swap(int a[], int n, int i, int j) {
  if (i &lt; 0 || j &lt; 0 || i &gt;= n || j &gt;= n) { ... exit(3); }
  if (++abyss_ops &gt; 400) { ... exit(4); }
  swap(a[i], a[j]);                       // 真的交换
  cout &lt;&lt; "ABYSS_SWAP " &lt;&lt; i &lt;&lt; " " &lt;&lt; j &lt;&lt; endl;
}</pre>
          <p>abyss_compare 只记录「这一轮扫到了谁、当前最小值在哪」，不动数组；abyss_swap 才真的交换并记录。编程台按这两类记录回放：扫描时高亮比较位置，交换时两条鱼真的换位。</p>
          <p>每次比较后调用 abyss_compare，程序才能看到你的扫描过程。这一步只扫描，不交换。</p>
          <p class="lab-modal__note">运行后应该有 9 次比较；最后 minIndex 是 9，指向最小鱼 1。</p>`,
      },
      hints:['用 <code>minIndex</code> 记住当前最小值的下标；j 从 1 到 9 扫描。','如果 a[j] 更小就更新 minIndex；每次比较后调用 abyss_compare(a, 10, j, minIndex)。'],
      check:(events,final)=>checkSelectionScan(events,final),
    },
    {
      id:'swap',label:'换到前面',title:'第 3 步 · 换到前面',
      starter:SEL_SWAP_START,reference:SEL_SWAP_REF,
      lesson:{
        title:'第 3 步 · 换到前面',
        body:`<p>扫描结束后，minIndex 指向剩下的鱼里最小的一条。让它和未排序区的第一条交换。</p>
          <pre>abyss_swap(a, 10, 0, minIndex);</pre>
          <p>只交换这一次。交换之后，第 1 条就是 1；原来第 1 条的 10 会到 minIndex 的位置。</p>
          <p class="lab-modal__note">这一步先手动完成第 1 轮；下一步再把扫描和交换放进外层循环。</p>`,
      },
      hints:['扫描的代码保留；在循环后面调用 <code>abyss_swap(a, 10, 0, minIndex)</code>。','交换的两个下标是 0 和 minIndex，不是固定的 0 和 1。'],
      check:(events,final)=>checkSelectionSwap(events,final),
    },
    {
      id:'sort',label:'重复整趟',title:'第 4 步 · 重复整趟',
      starter:SEL_FULL_START,reference:SEL_FULL_REF,
      lesson:{
        title:'第 4 步 · 重复整趟',
        body:`<p>把扫描和交换放进外层循环：i 从 0 到 8。第 i 轮，未排序区从 i 开始。</p>
          <pre>for (int i = 0; i &lt; 9; i++) {
  int minIndex = i;
  for (int j = i + 1; j &lt; 10; j++) {
    if (a[j] &lt; a[minIndex]) minIndex = j;
    abyss_compare(a, 10, j, minIndex);
  }
  abyss_swap(a, 10, i, minIndex);
}</pre>
          <p>每轮只交换一次，把最小的鱼换到未排序区最前面。9 轮后鱼群排好。</p>
          <p class="lab-modal__note">完整的选择排序会做 45 次比较、9 次交换；和冒泡的 45 次交换相比，交换次数少很多。</p>`,
      },
      hints:['外面再加一层 for：i 从 0 到 8。','每轮 minIndex = i；内层 j 从 i + 1 到 9；扫描结束后 abyss_swap(a, 10, i, minIndex)。'],
      check:(events,final)=>checkSelectionFull(events,final),
    },
  ];

  /* ---------- shunting-yard scenario ---------- */

  // The teaching machine: sy_emit / sy_push / sy_pop / sy_pair print one trace
  // line each; sy_finish() flushes the stack and prints the postfix; sy_eval
  // records every evaluation step of the final single-stack pass.
  const SY_PROLOGUE=[
    '#include <iostream>',
    '#include <cstdlib>',
    '#include <vector>',
    '#include <string>',
    'using namespace std;',
    '',
    'static vector<string> sy_queue;   // postfix output queue',
    'static vector<char> sy_stack;     // operator stack',
    'static int sy_ops = 0;',
    '',
    'void sy_emit(int value) {',
    '  if (++sy_ops > 300) { cout << "ABYSS_TOOMANY" << endl; exit(4); }',
    '  sy_queue.push_back(to_string(value));',
    '  cout << "ABYSS_EMIT " << value << endl;',
    '}',
    '',
    'void sy_push(char op) {',
    '  if (op != \'+\' && op != \'-\' && op != \'*\' && op != \'/\' && op != \'(\') {',
    '    cout << "ABYSS_BADOP " << op << endl; exit(3);',
    '  }',
    '  if (++sy_ops > 300) { cout << "ABYSS_TOOMANY" << endl; exit(4); }',
    '  sy_stack.push_back(op);',
    '  cout << "ABYSS_PUSH " << op << endl;',
    '}',
    '',
    'void sy_pop() {',
    '  if (sy_stack.empty()) { cout << "ABYSS_EMPTY" << endl; exit(5); }',
    '  if (++sy_ops > 300) { cout << "ABYSS_TOOMANY" << endl; exit(4); }',
    '  char op = sy_stack.back();',
    '  sy_stack.pop_back();',
    '  sy_queue.push_back(string(1, op));',
    '  cout << "ABYSS_POP " << op << endl;',
    '}',
    '',
    'void sy_pair() {',
    '  if (sy_stack.empty() || sy_stack.back() != \'(\') {',
    '    cout << "ABYSS_NOPAREN" << endl; exit(6);',
    '  }',
    '  if (++sy_ops > 300) { cout << "ABYSS_TOOMANY" << endl; exit(4); }',
    '  sy_stack.pop_back();',
    '  cout << "ABYSS_PAIR" << endl;',
    '}',
    '',
    'bool sy_empty() { return sy_stack.empty(); }',
    'char sy_top() { return sy_stack.empty() ? 0 : sy_stack.back(); }',
    'int sy_prec(char op) { return op == \'*\' || op == \'/\' ? 2 : 1; }',
    '',
    'void sy_finish() {',
    '  while (!sy_stack.empty()) {',
    '    if (sy_stack.back() == \'(\') { cout << "ABYSS_STUCK" << endl; exit(7); }',
    '    sy_pop();',
    '  }',
    '  cout << "ABYSS_RPN";',
    '  for (const string& t : sy_queue) cout << " " << t;',
    '  cout << endl;',
    '}',
    '',
    'string sy_rpn() {',
    '  string s;',
    '  for (const string& t : sy_queue) {',
    '    if (!s.empty()) s += " ";',
    '    s += t;',
    '  }',
    '  return s;',
    '}',
    '',
    'int sy_eval(int a, int b, char op) {',
    '  if (++sy_ops > 300) { cout << "ABYSS_TOOMANY" << endl; exit(4); }',
    '  int r = op == \'+\' ? a + b : op == \'-\' ? a - b : a * b;',
    '  cout << "ABYSS_EVAL " << a << " " << b << " " << op << " " << r << endl;',
    '  return r;',
    '}',
  ].join('\n');

  const SY_MAIN=(infix,body)=>`int main() {\n  string infix = ${infix};\n\n${body}\n\n  return 0;\n}`;
  const SY_PRINT='  for (char c : infix) cout << c << " ";';
  const SY_NAIVE=`  for (char c : infix) {\n    if (c >= '0' && c <= '9') sy_emit(c - '0');\n    else sy_push(c);\n  }\n  sy_finish();`;
  const SY_RULES=`  for (char c : infix) {\n    if (c >= '0' && c <= '9') sy_emit(c - '0');\n    else {\n      while (!sy_empty() && sy_prec(sy_top()) >= sy_prec(c)) sy_pop();\n      sy_push(c);\n    }\n  }\n  sy_finish();`;
  const SY_FULL=`  for (char c : infix) {\n    if (c >= '0' && c <= '9') sy_emit(c - '0');\n    else if (c == '(') sy_push(c);\n    else if (c == ')') {\n      while (sy_top() != '(') sy_pop();\n      sy_pair();\n    }\n    else {\n      while (!sy_empty() && sy_top() != '(' && sy_prec(sy_top()) >= sy_prec(c)) sy_pop();\n      sy_push(c);\n    }\n  }\n  sy_finish();\n\n  string rpn = sy_rpn();\n  vector<int> st;\n  for (char t : rpn) {\n    if (t == ' ') continue;\n    if (t >= '0' && t <= '9') st.push_back(t - '0');\n    else {\n      int b = st.back(); st.pop_back();\n      int a = st.back(); st.pop_back();\n      st.push_back(sy_eval(a, b, t));\n    }\n  }\n  cout << st.back() << endl;`;

  const SY_STAGES_4=[
    {
      id:'print',label:'打印中缀',title:'第 1 步 · 打印中缀',
      starter:SY_MAIN('"3*4+5"','  // 第 1 步：打印中缀表达式'),
      reference:SY_MAIN('"3*4+5"',SY_PRINT),
      lesson:{
        title:'第 1 步 · 打印中缀',
        body:`<p>这一关写 Shunting-yard：把中缀表达式转成后缀，再用一个栈求值。中缀是 "3*4+5"。</p>
          <p>第 1 步先让程序读一遍：用 for 循环遍历字符串 infix，把每个字符打印出来，字符之间加空格。</p>
          <pre>for (char c : infix) cout &lt;&lt; c &lt;&lt; " ";</pre>
          <p class="lab-modal__note">运行后输出里应该出现 3 * 4 + 5。</p>`,
      },
      hints:['用 for 循环遍历 string infix 的每个字符。','循环体里 cout << c << " ";，字符之间加空格。'],
      check:(trace,stdout)=>{
        if(trace.events.length)return {ok:false,message:'第 1 步只打印中缀表达式，先不要调用 sy_emit / sy_push。',line:lineOf(/sy_(?:emit|push)\s*\(/)};
        const print=stdout.split(/\r?\n/).map((line)=>line.trim()).filter((line)=>line&&!line.startsWith('ABYSS_')).join('').replace(/\s+/g,'');
        if(!print.includes('3*4+5'))return {ok:false,message:'打印的内容不对：应该把 "3*4+5" 的每个字符都打出来。',line:lineOf(/cout\s*</)};
        return {ok:true,events:[],emits:0,pops:0};
      },
    },
    {
      id:'naive',label:'数字直出 符号入栈',title:'第 2 步 · 数字直出、符号入栈',
      starter:SY_MAIN('"3*4+5"',`${SY_PRINT}\n\n  // 第 2 步：数字入队，符号入栈`),
      reference:SY_MAIN('"3*4+5"',SY_NAIVE),
      lesson:{
        title:'第 2 步 · 数字直出、符号入栈',
        body:`<p>先把管道跑通，暂时不管优先级：数字直接送进输出队列，运算符压进符栈。</p>
          <pre>for (char c : infix) {
  if (c &gt;= '0' &amp;&amp; c &lt;= '9') sy_emit(c - '0');
  else sy_push(c);
}
sy_finish();</pre>
          <p>sy_emit / sy_push / sy_finish 也是编程台预先写好的，你只调用。它们的实现大意是：</p>
          <pre>vector&lt;string&gt; sy_queue;   // 输出队列
vector&lt;char&gt; sy_stack;     // 符栈

void sy_emit(int value) {
  sy_queue.push_back(to_string(value));     // 进输出队列
  cout &lt;&lt; "ABYSS_EMIT " &lt;&lt; value &lt;&lt; endl;    // 记录一步
}

void sy_push(char op) {
  if (op 不是 + - * / ( ) { ... exit(3); }   // 防非法符号
  sy_stack.push_back(op);                   // 进符栈
  cout &lt;&lt; "ABYSS_PUSH " &lt;&lt; op &lt;&lt; endl;
}

void sy_finish() {
  while (!sy_stack.empty()) sy_pop();       // 弹空符栈
  cout &lt;&lt; "ABYSS_RPN ..." &lt;&lt; endl;          // 打印整条后缀
}</pre>
          <p>三个函数都带调用次数保护，数据就存在编程台的队列和栈里；编程台读 ABYSS_ 开头的轨迹行回放动画。完整源码可以展开左侧「编程台提供的函数」。</p>
          <p>sy_finish() 会把符栈弹空并打印后缀。</p>
          <p class="lab-modal__note">这一步的结果是 3 4 5 + *——它是错的：+ 压在了 × 下面，先算了 4+5。观察它和正确答案差在哪。</p>`,
      },
      hints:['数字：sy_emit(c - \'0\')；符号：sy_push(c)。','遍历结束后调用 sy_finish() 弹空符栈。'],
      check:(trace)=>{
        const expected=['emit3','push*','emit4','push+','emit5','pop+','pop*'];
        const diff=syDiff(trace.events,expected);
        if(diff)return {ok:false,message:syDiffMessage(diff,1),line:lineOf(/sy_(?:emit|push|pop|finish)\s*\(/)};
        if(trace.rpn!=='3 4 5 + *')return {ok:false,message:'后缀不对：不加优先级规则时应该是 3 4 5 + *。',line:lineOf(/sy_finish\s*\(/)};
        return {ok:true,events:trace.events,rpn:trace.rpn,emits:3,pops:2};
      },
    },
    {
      id:'rules',label:'优先级弹栈',title:'第 3 步 · 优先级规则',
      starter:SY_MAIN('"3*4+5"',`${SY_NAIVE}\n\n  // 第 3 步：压入前先弹出优先级更高的栈顶`),
      reference:SY_MAIN('"3*4+5"',SY_RULES),
      lesson:{
        title:'第 3 步 · 优先级规则',
        body:`<p>第 2 步的后缀 3 4 5 + * 会先算 4+5。规则：压入新符号之前，把栈顶优先级 ≥ 新符号的弹到输出。</p>
          <pre>while (!sy_empty() &amp;&amp; sy_prec(sy_top()) &gt;= sy_prec(c)) sy_pop();
sy_push(c);</pre>
          <p class="lab-modal__note">读到 + 时栈顶是 *：优先级 2 ≥ 1，先把 * 弹出，再压 +。正确后缀 3 4 * 5 +，等于 17。</p>`,
      },
      hints:['压入前加一个 while：符栈非空且 sy_prec(sy_top()) >= sy_prec(c)。','循环体是 sy_pop()；循环结束后再 sy_push(c)。'],
      check:(trace)=>{
        const expected=['emit3','push*','emit4','pop*','push+','emit5','pop+'];
        const diff=syDiff(trace.events,expected);
        if(diff)return {ok:false,message:syDiffMessage(diff,1),line:lineOf(/sy_(?:pop|push|prec)\s*\(/)};
        if(trace.rpn!=='3 4 * 5 +')return {ok:false,message:'后缀不对：加上优先级规则后应该是 3 4 * 5 +。',line:lineOf(/sy_finish\s*\(/)};
        return {ok:true,events:trace.events,rpn:trace.rpn,emits:3,pops:2};
      },
    },
    {
      id:'full',label:'括号 + 求值',title:'第 4 步 · 括号与求值',
      starter:SY_MAIN('"(3+4)*5"',`${SY_RULES}\n\n  // 第 4 步：处理括号，再求后缀的值`),
      reference:SY_MAIN('"(3+4)*5"',SY_FULL),
      lesson:{
        title:'第 4 步 · 括号与求值',
        body:`<p>中缀换成 "(3+4)*5"。左括号直接压栈；读到右括号时，把栈顶弹到输出，直到左括号露出来，再用 sy_pair() 把它丢弃。</p>
          <pre>else if (c == '(') sy_push(c);
else if (c == ')') {
  while (sy_top() != '(') sy_pop();
  sy_pair();
}</pre>
          <p>后缀是 3 4 + 5 *。最后用 sy_rpn() 取回后缀，再用一个数栈求值：数字入栈；符号弹出两个数，用 sy_eval(a, b, 符号) 算一步再压回。</p>
          <p>sy_pair / sy_rpn / sy_eval 也是编程台提供的：sy_pair 检查栈顶确实是左括号后把它丢掉（配对）；sy_rpn 把输出队列拼成 "3 4 + 5 *" 这样的字符串；sy_eval 算一步并打印 ABYSS_EVAL，回放时就能逐步看到求值。完整源码在左侧「编程台提供的函数」。</p>
          <p class="lab-modal__note">先弹出的数是右操作数。完整流程：3+4=7，7×5=35。</p>`,
      },
      hints:['右括号分支：while 循环里只要 sy_top() 不是左括号就 sy_pop()，然后 sy_pair()。','求值：vector<int> st；数字入栈，符号先弹 b 再弹 a，sy_eval(a, b, t) 压回。'],
      check:(trace,stdout)=>{
        const expected=['push(','emit3','push+','emit4','pop+','pair','push*','emit5','pop*'];
        const diff=syDiff(trace.events,expected);
        if(diff)return {ok:false,message:syDiffMessage(diff,1),line:lineOf(/sy_(?:pop|push|pair)\s*\(/)};
        if(trace.rpn!=='3 4 + 5 *')return {ok:false,message:'后缀不对：(3+4)*5 应该转成 3 4 + 5 *。',line:lineOf(/sy_finish\s*\(/)};
        const wantEvals=[[3,4,'+',7],[7,5,'*',35]];
        for(let index=0;index<wantEvals.length;index++){
          const got=trace.evals[index];
          if(!got)return {ok:false,message:`只看到 ${trace.evals.length} 次求值：后缀里的每个符号都要 sy_eval 一步。`,line:lineOf(/sy_eval\s*\(/)};
          if(got.a!==wantEvals[index][0]||got.b!==wantEvals[index][1]||got.op!==wantEvals[index][2]||got.r!==wantEvals[index][3]){
            return {ok:false,message:`第 ${index+1} 次求值应该是 ${wantEvals[index][0]} ${wantEvals[index][2]} ${wantEvals[index][1]} = ${wantEvals[index][3]}；程序算的是 ${got.a} ${got.op} ${got.b} = ${got.r}。检查弹出顺序：先弹出的数是右操作数。`,line:lineOf(/sy_eval\s*\(/)};
          }
        }
        const answer=parseSyAnswer(stdout);
        if(answer!==35)return {ok:false,message:`最后要打印求值结果。现在打印的是 ${answer??'没有数字'}，应该输出 35。`,line:lineOf(/cout\s*</)};
        return {ok:true,events:trace.events,evals:trace.evals,rpn:trace.rpn,answer,emits:3,pops:2};
      },
    },
  ];

  const ALGORITHMS={
    bubble:{
      id:'bubble',title:'小鱼冒泡排序',
      prologue:BUBBLE_PROLOGUE,
      stages:BUBBLE_STAGES_4,
      linePatterns:{compare:/\bif\s*\(/,swap:/\bswap\s*\(/},
      analyse:analyseBubbleStage,
      validate:validateBubble,
      replay:replayBubble,
      completionId:'bubble',
      success:{
        title:'试炼完成',
        text:'你的程序让 10 条鱼按体型排好了。',
        note:'系统已记录这次冒泡排序。',
      },
    },
    selection:{
      id:'selection',title:'选择排序',
      prologue:SELECTION_PROLOGUE,
      stages:SELECTION_STAGES_4,
      linePatterns:{compare:/\babyss_compare\s*\(/,swap:/\babyss_swap\s*\(/},
      analyse:analyseSelectionStage,
      validate:validateSelection,
      replay:replaySelection,
      completionId:'selection',
      success:{
        title:'试炼完成',
        text:'你的程序每轮扫描剩下的鱼，找到最小值再交换。',
        note:'系统已记录这次选择排序：45 次比较、9 次交换。',
      },
    },
    shunting:{
      id:'shunting',title:'中缀转后缀 · Shunting-yard',
      laneKind:'rpn',
      prologue:SY_PROLOGUE,
      stages:SY_STAGES_4,
      linePatterns:{compare:/sy_(?:pop|push|pair)\s*\(/,swap:/sy_eval\s*\(/},
      analyse:analyseSyStage,
      validate:validateShunting,
      replay:replaySy,
      completionId:'operators-middle',
      stats:['次入队','次弹栈'],
      readout:['输出','弹栈','进度'],
      success:{
        title:'试炼完成',
        text:'你的程序把中缀转成了后缀，并用一个栈求出了 35。',
        note:'系统已记录这次 Shunting-yard：中缀 → 后缀 → 求值。',
      },
    },
  };

  /* ---------- trace parsing and checks ---------- */

  function parseBubbleTrace(stdout){
    const steps=[];
    let kind='ok',bounds=null;
    for(const raw of stdout.split(/\r?\n/)){
      const line=raw.trim();
      if(!line)continue;
      if(line.startsWith('ABYSS_STEP')){
        const parts=line.split(/\s+/);
        const j=Number(parts[1]);
        const values=parts.slice(2).map(Number);
        if(!Number.isInteger(j)||values.length!==N||!values.every(Number.isInteger))return {kind:'malformed',steps};
        steps.push({j,values});
        if(steps.length>2000)return {kind:'toomany',steps};
      }else if(line.startsWith('ABYSS_BOUNDS')){
        kind='bounds';bounds=Number(line.split(/\s+/)[1]);
      }else if(line==='ABYSS_TOOMANY'){
        kind='toomany';
      }
    }
    return {kind,bounds,steps};
  }

  function parseSelectionTrace(stdout){
    const events=[];
    let kind='ok',bounds=null;
    for(const raw of stdout.split(/\r?\n/)){
      const line=raw.trim();
      if(!line)continue;
      if(line.startsWith('ABYSS_CMP')){
        const parts=line.split(/\s+/),i=Number(parts[1]),min=Number(parts[2]);
        if(!Number.isInteger(i)||!Number.isInteger(min))return {kind:'malformed',events};
        events.push({type:'cmp',i,min});
        if(events.length>400)return {kind:'toomany',events};
      }else if(line.startsWith('ABYSS_SWAP')){
        const parts=line.split(/\s+/),i=Number(parts[1]),j=Number(parts[2]);
        if(!Number.isInteger(i)||!Number.isInteger(j))return {kind:'malformed',events};
        events.push({type:'swap',i,j});
        if(events.length>400)return {kind:'toomany',events};
      }else if(line.startsWith('ABYSS_BOUNDS')){
        kind='bounds';bounds=line.split(/\s+/).slice(1).map(Number);
      }else if(line==='ABYSS_TOOMANY'){
        kind='toomany';
      }
    }
    return {kind,bounds,events};
  }

  function parseSyTrace(stdout){
    const events=[],evals=[];
    let kind='ok',rpn=null;
    for(const raw of stdout.split(/\r?\n/)){
      const line=raw.trim();
      if(!line)continue;
      if(line.startsWith('ABYSS_EMIT')){
        const value=Number(line.split(/\s+/)[1]);
        if(!Number.isInteger(value))return {kind:'malformed',events,evals};
        events.push({type:'emit',value});
      }else if(line.startsWith('ABYSS_PUSH')){
        events.push({type:'push',op:line.split(/\s+/)[1]});
      }else if(line.startsWith('ABYSS_POP')){
        events.push({type:'pop',op:line.split(/\s+/)[1]});
      }else if(line==='ABYSS_PAIR'){
        events.push({type:'pair'});
      }else if(line.startsWith('ABYSS_RPN')){
        rpn=line.slice('ABYSS_RPN'.length).trim();
      }else if(line.startsWith('ABYSS_EVAL')){
        const parts=line.split(/\s+/);
        evals.push({a:Number(parts[1]),b:Number(parts[2]),op:parts[3],r:Number(parts[4])});
      }else if(line==='ABYSS_TOOMANY'){kind='toomany';}
      else if(line.startsWith('ABYSS_BADOP')){kind='badop';}
      else if(line==='ABYSS_EMPTY'){kind='empty';}
      else if(line==='ABYSS_NOPAREN'){kind='noparen';}
      else if(line==='ABYSS_STUCK'){kind='stuck';}
      if(events.length>400)return {kind:'toomany',events,evals};
    }
    return {kind,rpn,events,evals};
  }

  function parseSyAnswer(stdout){
    for(const raw of stdout.split(/\r?\n/).reverse()){
      const line=raw.trim();
      if(!line||line.startsWith('ABYSS_'))continue;
      const value=Number(line);
      if(Number.isInteger(value))return value;
    }
    return null;
  }

  function syEventCode(event){
    if(event.type==='emit')return `emit${event.value}`;
    if(event.type==='push')return `push${event.op}`;
    if(event.type==='pop')return `pop${event.op}`;
    return 'pair';
  }

  function syDescribe(code){
    if(!code)return '没有操作';
    if(code==='pair')return '用 sy_pair() 丢弃配对的括号';
    if(code.startsWith('emit'))return `把 ${code.slice(4)} 送进输出队列 sy_emit(${code.slice(4)})`;
    if(code.startsWith('push'))return `把 ${code.slice(4)} 压进符栈 sy_push('${code.slice(4)}')`;
    return `把 ${code.slice(4)} 弹出到输出 sy_pop()`;
  }

  function syDiff(events,expected){
    for(let index=0;index<Math.max(events.length,expected.length);index++){
      const got=events[index]?syEventCode(events[index]):null;
      const want=expected[index]||null;
      if(got!==want)return {index,got,want};
    }
    return null;
  }

  function syDiffMessage(diff,offset){
    return `第 ${diff.index+offset} 个操作应该是「${syDescribe(diff.want)}」，程序做的是「${syDescribe(diff.got)}」。`;
  }

  function analyseSyStage(result,stageIndex){
    const stdout=result.run?.stdout||'';
    const trace=parseSyTrace(stdout);
    if(trace.kind==='malformed')return {ok:false,hardError:true,message:'编程台的轨迹格式不对。sy_emit / sy_push / sy_pop 会自己打印，不要手动打印 ABYSS_ 开头的行。'};
    if(trace.kind==='toomany')return {ok:false,hardError:true,message:'轨迹超过 300 次操作，循环可能没有正常结束。'};
    if(trace.kind==='badop')return {ok:false,hardError:true,line:lineOf(/sy_push\s*\(/),message:'sy_push 只接受 + - * / 和左括号。右括号要先把栈顶弹到输出，再用 sy_pair() 配对。'};
    if(trace.kind==='empty')return {ok:false,hardError:true,line:lineOf(/sy_pop\s*\(/),message:'符栈已经空了还在弹出。检查 while 循环的条件。'};
    if(trace.kind==='noparen')return {ok:false,hardError:true,line:lineOf(/sy_pair\s*\(/),message:'sy_pair() 前面栈顶不是左括号。右括号要先把栈顶弹到输出，直到左括号露出来。'};
    if(trace.kind==='stuck')return {ok:false,hardError:true,line:lineOf(/sy_finish\s*\(/),message:'结束时符栈里还有左括号没有配对。检查右括号的处理。'};
    return SY_STAGES_4[stageIndex].check(trace,stdout);
  }

  function parseFinal(stdout){
    const lines=stdout.trim().split(/\r?\n/).reverse();
    for(const raw of lines){
      const line=raw.trim();
      if(!line||line.startsWith('ABYSS_'))continue;
      const values=line.split(/\s+/).map(Number);
      if(values.length===N&&values.every(Number.isInteger))return values;
    }
    return null;
  }

  function sameValues(a,b){
    return a.length===b.length&&a.every((value,index)=>value===b[index]);
  }

  function isSorted(values){
    return values.every((value,index)=>index===0||values[index-1]<=value);
  }

  function changedIndices(a,b){
    const changed=[];
    for(let index=0;index<a.length;index++)if(a[index]!==b[index])changed.push(index);
    return changed;
  }

  function analyseBubbleFull(trace,final){
    if(!final)return {ok:false,message:`程序没有打印最终的鱼群顺序。main 末尾要打印 ${N} 个数字。`};
    if(!trace.steps.length)return {ok:false,message:'程序没有输出轨迹。abyss_step(a, 10, j) 要在循环里、每次比较前调用。'};
    if(!sameValues(trace.steps[0].values,FISH))return {ok:false,message:'鱼群的初始顺序被改动了。鱼群里的鱼固定是 10 到 1，请恢复数组初始值。'};
    if(!isSorted(final))return {ok:false,line:lineOf(/\bif\s*\(/),message:`程序能运行，但最后是 ${final.join(' ')}，还不是升序。检查比较方向：左边更大时才交换。`};
    const states=[...trace.steps.map((step)=>step.values),final];
    let swaps=0;
    for(let index=0;index<trace.steps.length;index++){
      const j=trace.steps[index].j;
      const changed=changedIndices(states[index],states[index+1]);
      if(!changed.length)continue;
      if(changed.length!==2||!changed.includes(j)||!changed.includes(j+1)){
        return {ok:false,line:lineOf(/\bswap\s*\(/),message:`第 ${index+1} 次比较后，第 ${changed.map((value)=>value+1).join('、')} 条鱼被改动了。冒泡排序只允许交换相邻的 a[j] 和 a[j + 1]。`};
      }
      swaps++;
    }
    if(!swaps)return {ok:false,line:lineOf(/\bswap\s*\(/),message:'程序运行了，但一条鱼都没有交换。检查 if 里的 swap 是否真的执行。'};
    return {ok:true,steps:trace.steps,final,comparisons:trace.steps.length,swaps};
  }

  function analyseBubbleStage(result,stageIndex){
    const stdout=result.run?.stdout||'';
    const trace=parseBubbleTrace(stdout);
    const final=parseFinal(stdout);
    if(trace.kind==='malformed')return {ok:false,hardError:true,message:'abyss_step 的输出格式不对。每次比较前打印一行："ABYSS_STEP " + j + 10 条鱼，数字之间用空格。'};
    if(trace.kind==='toomany')return {ok:false,hardError:true,message:'轨迹太长或比较次数超过 400 次，循环可能没有正常结束。'};
    if(trace.kind==='bounds'){
      const line=lineOf(/for\s*\(\s*(?:int\s+)?j/);
      return {ok:false,hardError:true,line,message:`内层循环越界了：j = ${trace.bounds} 时访问 a[j + 1]，会碰到第 ${trace.bounds+2} 条鱼，但数组只有 ${N} 条。检查内层循环的上界。`};
    }
    const bad=trace.steps.find((step)=>step.j<0||step.j+1>=N);
    if(bad){
      const line=lineOf(/for\s*\(\s*(?:int\s+)?j/);
      return {ok:false,hardError:true,line,message:`第 ${trace.steps.indexOf(bad)+1} 步的 j = ${bad.j}，a[j + 1] 已经越过第 ${N} 条鱼。检查内层循环的上界。`};
    }
    return BUBBLE_STAGES_4[stageIndex].check(trace,final,stdout);
  }

  function expectedMinIndex(values,from,to){
    let best=from;
    for(let index=from+1;index<=to;index++)if(values[index]<values[best])best=index;
    return best;
  }

  function walkSelection(events){
    let arr=[...FISH],round=0,comparisons=0,swaps=0,lastScan=0;
    for(const event of events){
      if(event.type==='cmp'){
        comparisons++;
        if(event.i<0||event.i>=N||event.min<0||event.min>=N){
          return {ok:false,message:`第 ${comparisons} 次比较的下标越界：abyss_compare 的两个下标必须在 0 到 ${N-1} 之间。`,line:lineOf(/\babyss_compare\s*\(/)};
        }
        if(event.i!==lastScan+1){
          return {ok:false,message:`第 ${comparisons} 次比较扫描的是 a[${event.i}]，应该继续扫描 a[${lastScan+1}]。扫描要逐个走完。`,line:lineOf(/for\s*\(\s*(?:int\s+)?j/)};
        }
        const expected=expectedMinIndex(arr,round,event.i);
        if(event.min!==expected){
          return {ok:false,message:`第 ${comparisons} 次比较时 minIndex = ${event.min}，但已经扫过的鱼里最小的是 a[${expected}]。检查 if 的条件和 minIndex 的更新。`,line:lineOf(/\bif\s*\(/)};
        }
        lastScan=event.i;
      }else{
        if(event.i<0||event.i>=N||event.j<0||event.j>=N){
          return {ok:false,message:`abyss_swap 的下标越界：必须在 0 到 ${N-1} 之间。`,line:lineOf(/\babyss_swap\s*\(/)};
        }
        if(event.i!==round){
          return {ok:false,message:`第 ${round+1} 轮应该交换 a[${round}]；现在交换的是 a[${event.i}]。`,line:lineOf(/\babyss_swap\s*\(/)};
        }
        const expected=expectedMinIndex(arr,round,N-1);
        if(event.j!==expected){
          return {ok:false,message:`第 ${round+1} 轮扫描出的最小值是 a[${expected}]，但 abyss_swap 交换的是 a[${event.j}]。检查 minIndex。`,line:lineOf(/\babyss_swap\s*\(/)};
        }
        [arr[round],arr[event.j]]=[arr[event.j],arr[round]];
        round++;swaps++;lastScan=round;
      }
    }
    return {ok:true,arr,rounds:round,comparisons,swaps,lastScan};
  }

  function checkSelectionScan(events,final){
    if(events.some((event)=>event.type==='swap')){
      return {ok:false,message:'第 2 步先只扫描，不交换。等找到最小值后，下一步再用 abyss_swap。',line:lineOf(/\babyss_swap\s*\(/)};
    }
    const walked=walkSelection(events);
    if(!walked.ok)return walked;
    if(walked.comparisons!==9)return {ok:false,message:`扫描应该比较 9 次（j = 1 到 9）；现在看到 ${walked.comparisons} 次。`,line:lineOf(/for\s*\(\s*(?:int\s+)?j/)};
    if(walked.lastScan!==N-1)return {ok:false,message:'扫描没有走到数组末尾。j 要一直增加到 9。',line:lineOf(/for\s*\(\s*(?:int\s+)?j/)};
    if(!final)return {ok:false,message:'最后要打印 10 条鱼。'};
    if(!sameValues(final,FISH))return {ok:false,message:'只扫描不应该改变鱼群；最后打印的应该还是 10 到 1。',line:lineOf(/cout\s*<</)};
    return {ok:true,events,final,comparisons:9,swaps:0};
  }

  function checkSelectionSwap(events,final){
    const walked=walkSelection(events);
    if(!walked.ok)return walked;
    if(walked.swaps===0)return {ok:false,message:'找到最小值后，要用 abyss_swap(a, 10, 0, minIndex) 把它换到第 1 位。',line:lineOf(/\babyss_swap\s*\(/)||lineOf(/cout\s*<</)};
    if(walked.swaps>1)return {ok:false,message:'第 3 步只处理第 1 轮：扫描一次，交换一次；外层循环留到下一步。',line:lineOf(/\babyss_swap\s*\(/)};
    if(walked.comparisons!==9)return {ok:false,message:`这一轮应该比较 9 次；现在看到 ${walked.comparisons} 次。`,line:lineOf(/for\s*\(\s*(?:int\s+)?j/)};
    if(!final)return {ok:false,message:'最后要打印 10 条鱼。'};
    if(!sameValues(final,SEL_SWAP_FINAL))return {ok:false,message:`交换结果不对。第 1 条应该是 1，原来第 1 条的 10 应该到 a[9]。现在是 ${final.join(' ')}。`,line:lineOf(/\babyss_swap\s*\(/)};
    return {ok:true,events,final,comparisons:9,swaps:1};
  }

  function checkSelectionFull(events,final){
    const walked=walkSelection(events);
    if(!walked.ok)return walked;
    if(walked.rounds!==N-1)return {ok:false,message:`完整排序需要 ${N-1} 轮，每轮交换一次；现在完成了 ${walked.rounds} 轮。外层 i 要从 0 到 ${N-2}。`,line:lineOf(/for\s*\(\s*(?:int\s+)?i/)};
    if(walked.comparisons!==N*(N-1)/2)return {ok:false,message:`选择排序完整跑完应该比较 ${N*(N-1)/2} 次；现在看到 ${walked.comparisons} 次。每轮都要扫描剩下的鱼。`,line:lineOf(/for\s*\(\s*(?:int\s+)?j/)};
    if(!isSorted(walked.arr))return {ok:false,message:`程序运行了，但最后是 ${walked.arr.join(' ')}，还不是升序。检查每轮找到的最小值和交换位置。`,line:lineOf(/\babyss_swap\s*\(/)};
    if(!final)return {ok:false,message:`程序没有打印最终的鱼群顺序。main 末尾要打印 ${N} 个数字。`};
    if(!sameValues(final,walked.arr))return {ok:false,message:'最后打印的顺序和交换记录不一致。检查打印是否放在所有交换之后。',line:lineOf(/cout\s*<</)};
    return {ok:true,events,final,comparisons:walked.comparisons,swaps:walked.swaps};
  }

  function analyseSelectionStage(result,stageIndex){
    const stdout=result.run?.stdout||'';
    const trace=parseSelectionTrace(stdout);
    const final=parseFinal(stdout);
    if(trace.kind==='malformed')return {ok:false,hardError:true,message:'abyss 轨迹输出格式不对。abyss_compare / abyss_swap 会自己打印轨迹，不要手动打印 ABYSS_ 开头的行。'};
    if(trace.kind==='toomany')return {ok:false,hardError:true,message:'轨迹超过 400 次操作，循环可能没有正常结束。'};
    if(trace.kind==='bounds'){
      const [i,j]=trace.bounds||[];
      return {ok:false,hardError:true,line:lineOf(/\babyss_(?:compare|swap)\s*\(/),message:`abyss_compare / abyss_swap 的下标越界：收到了 ${i??'?'} 和 ${j??'?'}，但数组只有 ${N} 条鱼。`};
    }
    return SELECTION_STAGES_4[stageIndex].check(trace.events,final,stdout);
  }

  /* ---------- frontend validation ---------- */

  function mainCodeOf(code){
    const mainIndex=code.indexOf('int main');
    if(mainIndex<0)return '';
    const mainClose=code.indexOf('\n}',mainIndex);
    return code.slice(mainIndex,mainClose>=0?mainClose+2:code.length);
  }

  function validateSetup(code){
    const bytes=new TextEncoder().encode(code).length;
    if(bytes>16000)return {ok:false,message:'代码太长了。这一关只需要几步短代码。'};
    if(/<fstream>|<filesystem>|\b(system|popen|fork|execv|execl|ofstream|ifstream|filesystem)\s*\(/.test(code)){
      return {ok:false,message:'这一关只需要数组、循环和交换，不要使用文件或系统调用。'};
    }
    if(!code.trim())return {ok:false,message:'编辑器还是空的。点“清空”可以找回这一步的起点。'};
    const mainIndex=code.indexOf('int main');
    if(mainIndex<0)return {ok:false,message:'找不到 int main()。点“清空”可以找回这一步的起点。'};
    const mainCode=mainCodeOf(code);
    const declaration=/int\s+a\s*\[[^\]]*\]\s*=\s*\{([^}]*)\}/.exec(mainCode);
    if(!declaration)return {ok:false,message:'找不到 10 条鱼的数组。保留 main 里的数组。'};
    const values=declaration[1].split(',').map((part)=>Number(part.trim())).filter((value)=>Number.isInteger(value));
    if(values.length!==N||!sameValues(values,FISH)){
      return {ok:false,message:`鱼群要固定为 ${N} 条、从 ${N} 到 1：{${FISH.join(', ')}}。`};
    }
    if(!/cout\s*<</.test(mainCode))return {ok:false,message:'最后要打印鱼群：for (...) cout << a[i] << " ";'};
    return {ok:true,mainCode};
  }

  function validateBubble(code){
    const setup=validateSetup(code);
    if(!setup.ok)return setup;
    const mainCode=setup.mainCode;
    const stage=state.stage;
    if(stage===0){
      if(!/for\s*\(/.test(mainCode))return {ok:false,message:'第 1 步用 for 循环打印 10 条鱼。'};
      return {ok:true};
    }
    if(!/abyss_step\s*\(/.test(mainCode))return {ok:false,message:`第 ${stage+1} 步要调用编程台的 abyss_step(a, 10, j)。`};
    if(!/\bif\s*\(/.test(mainCode))return {ok:false,message:`第 ${stage+1} 步要比较相邻两条鱼。`};
    if(!/\bswap\s*\(/.test(mainCode))return {ok:false,message:`第 ${stage+1} 步要在 if 里交换相邻两条鱼。`};
    const traceIndex=mainCode.search(/abyss_step\s*\(/);
    const ifIndex=mainCode.search(/\bif\s*\(/);
    if(ifIndex>=0&&traceIndex>ifIndex)return {ok:false,message:'abyss_step 要放在 if 前面，程序才能记录这一步。'};
    const loopCount=(mainCode.match(/\bfor\s*\(/g)||[]).length;
    if(stage===1&&loopCount!==1)return {ok:false,message:'第 2 步只比较前两条，先不要加循环；保留打印用的 for。'};
    if(stage===2&&loopCount!==2)return {ok:false,message:'第 3 步先走一趟：加一层 for，不要提前套外层循环。'};
    if(stage===3&&loopCount<3)return {ok:false,message:'第 4 步要再加外层 for。'};
    return {ok:true};
  }

  function validateSelection(code){
    const setup=validateSetup(code);
    if(!setup.ok)return setup;
    const mainCode=setup.mainCode;
    const stage=state.stage;
    if(stage===0){
      if(!/for\s*\(/.test(mainCode))return {ok:false,message:'第 1 步用 for 循环打印 10 条鱼。'};
      return {ok:true};
    }
    if(!/\bminIndex\b/.test(mainCode))return {ok:false,message:`第 ${stage+1} 步要用 minIndex 记录最小值的下标。`};
    if(!/\bif\s*\(/.test(mainCode))return {ok:false,message:`第 ${stage+1} 步要比较 a[j] 和 a[minIndex]。`};
    if(!/abyss_compare\s*\(/.test(mainCode))return {ok:false,message:`第 ${stage+1} 步要调用 abyss_compare(a, 10, j, minIndex) 记录扫描。`};
    const compareIndex=mainCode.search(/abyss_compare\s*\(/);
    const ifIndex=mainCode.search(/\bif\s*\(/);
    if(compareIndex<ifIndex)return {ok:false,message:'abyss_compare 要放在 if 后面，记录更新后的 minIndex。'};
    const loopCount=(mainCode.match(/\bfor\s*\(/g)||[]).length;
    if(stage===1){
      if(/abyss_swap\s*\(/.test(mainCode))return {ok:false,message:'第 2 步先只扫描，不要交换；abyss_swap 留到下一步。'};
      if(loopCount!==2)return {ok:false,message:'第 2 步先写一个扫描循环；保留打印用的 for。'};
      return {ok:true};
    }
    if(!/abyss_swap\s*\(/.test(mainCode))return {ok:false,message:`第 ${stage+1} 步要用 abyss_swap(a, 10, ${stage===2?'0':'i'}, minIndex) 交换。`};
    if(stage===2&&loopCount!==2)return {ok:false,message:'第 3 步先只处理第 1 轮：加交换，但不要提前套外层循环。'};
    if(stage===3&&loopCount<3)return {ok:false,message:'第 4 步要再加外层 for，让每一轮都重新扫描和交换。'};
    return {ok:true};
  }

  function validateShunting(code){
    if(!code.trim())return {ok:false,message:'编辑器还是空的。点“清空”可以找回这一步的起点。'};
    if(code.indexOf('int main')<0)return {ok:false,message:'找不到 int main()。点“清空”可以找回这一步的起点。'};
    const mainCode=mainCodeOf(code);
    const stage=state.stage;
    if(stage===0){
      if(!/for\s*\(/.test(mainCode))return {ok:false,message:'第 1 步用 for 循环遍历字符串 infix 的每个字符。'};
      if(!/cout\s*</.test(mainCode))return {ok:false,message:'第 1 步要打印读到的字符。'};
      return {ok:true};
    }
    if(!/sy_emit\s*\(/.test(mainCode))return {ok:false,message:`第 ${stage+1} 步要用 sy_emit(数字) 把数字送进输出队列。`};
    if(!/sy_push\s*\(/.test(mainCode))return {ok:false,message:`第 ${stage+1} 步要用 sy_push(符号) 把运算符压进符栈。`};
    if(stage===1){
      if(!/sy_finish\s*\(/.test(mainCode))return {ok:false,message:'读完表达式后调用 sy_finish() 弹空符栈并打印后缀。'};
      if(/sy_prec|sy_empty|sy_top/.test(mainCode))return {ok:false,message:'第 2 步先不考虑优先级：读到的符号直接压栈。'};
      return {ok:true};
    }
    if(!/sy_pop\s*\(/.test(mainCode))return {ok:false,message:'第 3 步要在压入前用 sy_pop() 弹出优先级更高的栈顶。'};
    if(!/sy_prec\s*\(/.test(mainCode))return {ok:false,message:'第 3 步要用 sy_prec(符号) 比较优先级。'};
    if(stage===2){
      if(!/sy_finish\s*\(/.test(mainCode))return {ok:false,message:'读完表达式后调用 sy_finish() 弹空符栈并打印后缀。'};
      if(!/sy_empty\s*\(/.test(mainCode))return {ok:false,message:'while 循环要用 sy_empty() 判断符栈是否为空。'};
      return {ok:true};
    }
    if(!/sy_pair\s*\(/.test(mainCode))return {ok:false,message:'第 4 步要在右括号处调用 sy_pair() 丢弃配对的左括号。'};
    if(!/sy_eval\s*\(/.test(mainCode))return {ok:false,message:'第 4 步求后缀的值：每个符号用 sy_eval(a, b, 符号) 算一步。'};
    if(!/sy_rpn\s*\(/.test(mainCode))return {ok:false,message:'第 4 步先用 sy_rpn() 拿到后缀表达式，再遍历求值。'};
    return {ok:true};
  }

  /* ---------- DOM ---------- */

  const panel=document.querySelector('#code-lab');
  const closeButton=document.querySelector('#lab-close');
  const serviceLabel=document.querySelector('#lab-service');
  const codeLabTitle=document.querySelector('#code-lab-title');
  const lane=document.querySelector('#lab-lane');
  const progress=document.querySelector('#lab-progress');
  const comparesOut=document.querySelector('#lab-compares');
  const swapsOut=document.querySelector('#lab-swaps');
  const passOut=document.querySelector('#lab-pass');
  const narration=document.querySelector('#lab-narration');
  const stageLabel=document.querySelector('#lab-stage-label');
  const questCount=document.querySelector('#lab-quest-count');
  const taskNodes=[...document.querySelectorAll('#lab-tasks [data-stage]')];
  const hintText=document.querySelector('#lab-hint-text');
  const hintButton=document.querySelector('#lab-hint');
  const prologueFold=document.querySelector('#lab-prologue-fold');
  const prologueCode=document.querySelector('#lab-prologue-code');
  const answerFold=document.querySelector('#lab-answer-fold');
  const answerCode=document.querySelector('#lab-answer-code');
  const answerFill=document.querySelector('#lab-answer-fill');
  const nextButton=document.querySelector('#lab-next');
  const lessonModal=document.querySelector('#lab-lesson');
  const lessonTitle=document.querySelector('#lab-lesson-title');
  const lessonBody=document.querySelector('#lab-lesson-body');
  const lessonStart=document.querySelector('#lab-lesson-start');
  const lessonCloseButton=document.querySelector('#lab-lesson-close');
  const lessonOpenButton=document.querySelector('#lab-lesson-open');
  const successModal=document.querySelector('#lab-success');
  const successTitle=document.querySelector('#lab-success-title');
  const successText=document.querySelector('#lab-success-text');
  const successNote=document.querySelector('#lab-success-note');
  const successCompares=document.querySelector('#lab-success-compares');
  const successSwaps=document.querySelector('#lab-success-swaps');
  const successReturn=document.querySelector('#lab-success-return');
  const successReplay=document.querySelector('#lab-success-replay');
  const successCloseButton=document.querySelector('#lab-success-close');
  const gutter=document.querySelector('#lab-gutter');
  const highlight=document.querySelector('#lab-highlight');
  const input=document.querySelector('#lab-input');
  const runButton=document.querySelector('#lab-run');
  const resetButton=document.querySelector('#lab-reset');
  const skipButton=document.querySelector('#lab-skip');
  const consoleBox=document.querySelector('#lab-console');
  const speedGroup=document.querySelector('.lab-speed');
  const speedButtons=[...document.querySelectorAll('[data-speed]')];
  const readoutSpans=[...document.querySelectorAll('.lab-readout span')];
  const successStatLabels=[...document.querySelectorAll('.lab-success__stats span')];

  const state={
    open:false,
    initialized:false,
    algorithm:'bubble',
    stage:0,
    stagePassed:false,
    busy:false,
    replaying:false,
    cancel:0,
    skip:false,
    speed:1,
    hint:0,
    lessonSeen:false,
    lessonOpen:false,
    successOpen:false,
    lastRun:null,
    errorLine:0,
    activeLine:0,
    activeKind:'',
    completed:false,
    service:'unknown',
    lines:{compare:0,swap:0},
    gutterPre:null,
  };

  function algo(){return ALGORITHMS[state.algorithm];}

  const slots=[];

  /* ---------- editor rendering ---------- */

  function escapeHtml(value){
    return value.replace(/[&<>"]/g,(char)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
  }

  function highlightLine(line){
    let html='',index=0;
    while(index<line.length){
      const char=line[index];
      if(char==='/'&&line[index+1]==='/'){
        html+=`<span class="tok-com">${escapeHtml(line.slice(index))}</span>`;
        break;
      }
      if(char==='"'||char==="'"){
        const quote=char;
        let end=index+1;
        while(end<line.length){
          if(line[end]==='\\'){end+=2;continue;}
          end++;
          if(line[end-1]===quote)break;
        }
        html+=`<span class="tok-str">${escapeHtml(line.slice(index,end))}</span>`;
        index=end;continue;
      }
      if(char==='#'){
        const include=/^#\s*include\s*(<[^>]*>|"[^"]*")/.exec(line.slice(index));
        if(include){
          html+=`<span class="tok-pre">${escapeHtml(include[0])}</span>`;
          index+=include[0].length;continue;
        }
      }
      if(/[0-9]/.test(char)){
        const number=/^[0-9]+(?:\.[0-9]+)?/.exec(line.slice(index));
        html+=`<span class="tok-num">${number[0]}</span>`;
        index+=number[0].length;continue;
      }
      if(/[A-Za-z_]/.test(char)){
        const word=/^[A-Za-z_][A-Za-z0-9_]*/.exec(line.slice(index))[0];
        let cls='';
        if(/^(for|if|else|return|using|namespace|static|const)$/.test(word))cls='tok-key';
        else if(/^(int|void|bool|char|double|float|string|vector)$/.test(word))cls='tok-type';
        else if(/^(cout|endl|cin|std|swap|main|abyss_step|abyss_compare|abyss_swap|exit|sy_emit|sy_push|sy_pop|sy_pair|sy_eval|sy_prec|sy_top|sy_empty|sy_finish|sy_rpn|to_string)$/.test(word))cls='tok-fn';
        html+=cls?`<span class="${cls}">${escapeHtml(word)}</span>`:escapeHtml(word);
        index+=word.length;continue;
      }
      html+=escapeHtml(char);index++;
    }
    return html;
  }

  function renderHighlight(){
    const lines=input.value.split('\n');
    highlight.innerHTML=lines.map((line,index)=>{
      const number=index+1;
      const classes=['code-line'];
      if(number===state.errorLine)classes.push('is-error');
      if(number===state.activeLine)classes.push(state.activeKind==='swap'?'is-swap':'is-active');
      return `<span class="${classes.join(' ')}">${highlightLine(line)}</span>`;
    }).join('');
    if(!state.gutterPre){
      state.gutterPre=document.createElement('pre');
      gutter.append(state.gutterPre);
    }
    state.gutterPre.textContent=Array.from({length:lines.length},(_,index)=>index+1).join('\n');
    syncScroll();
  }

  function syncScroll(){
    const top=input.scrollTop,left=input.scrollLeft;
    highlight.scrollTop=top;
    highlight.scrollLeft=left;
    if(state.gutterPre)state.gutterPre.style.transform=`translateY(${-top}px)`;
  }

  function scrollToLine(line){
    if(!line)return;
    const lineHeight=parseFloat(getComputedStyle(input).lineHeight)||19.8;
    const top=(line-1)*lineHeight;
    if(top<input.scrollTop||top>input.scrollTop+input.clientHeight-lineHeight*3){
      input.scrollTop=Math.max(0,top-input.clientHeight*.42);
      syncScroll();
    }
  }

  function lineOf(pattern,from=0){
    const lines=input.value.split('\n');
    for(let index=Math.max(0,from);index<lines.length;index++){
      if(pattern.test(lines[index]))return index+1;
    }
    return 0;
  }

  function mainStartLine(){
    return lineOf(/^\s*int\s+main\s*\(/);
  }

  /* ---------- fish lane ---------- */

  function fishStyle(fish,value){
    fish.style.setProperty('--fish-w',`${10+value*3}px`);
    fish.style.setProperty('--fish-h',`${8+value*2.4}px`);
    fish.style.setProperty('--fish',value%2?'#e29d55':'#62c5ca');
    fish.style.setProperty('--fish-shade',value%2?'#b56c46':'#348d9b');
  }

  function buildLane(values){
    lane.replaceChildren();
    slots.length=0;
    values.forEach((value)=>{
      const slot=document.createElement('div');
      slot.className='lab-slot';
      const fish=document.createElement('i');
      fish.className='lab-fish';
      fishStyle(fish,value);
      const label=document.createElement('span');
      label.className='lab-slot__value';
      label.textContent=String(value);
      slot.append(fish,label);
      lane.append(slot);
      slots.push(slot);
    });
  }

  function setSlotValue(index,value){
    const slot=slots[index];
    if(!slot)return;
    const fish=slot.querySelector('.lab-fish');
    fishStyle(fish,value);
    slot.querySelector('.lab-slot__value').textContent=String(value);
  }

  function resetTransforms(){
    for(const slot of slots){
      const fish=slot.querySelector('.lab-fish');
      if(!fish)continue;
      fish.style.transition='none';
      fish.style.transform='translateX(-42%)';
      fish.style.zIndex='';
    }
  }

  function clearHighlights(){
    for(const slot of slots)slot.classList.remove('is-pair','is-min');
  }

  function setPair(j){
    clearHighlights();
    slots[j]?.classList.add('is-pair');
    slots[j+1]?.classList.add('is-pair');
  }

  function setPairAt(scan,min){
    clearHighlights();
    slots[scan]?.classList.add('is-pair');
    if(min!==scan)slots[min]?.classList.add('is-pair');
    slots[min]?.classList.add('is-min');
  }

  function clearSorted(){
    for(const slot of slots)slot.classList.remove('is-sorted');
  }

  function setSorted(count){
    slots.forEach((slot,index)=>slot.classList.toggle('is-sorted',index<count));
  }

  function resetLane(){
    if(algo().laneKind==='rpn'){
      buildRpnLane();
    }else{
      lane.classList.remove('is-rpn');
      buildLane(FISH);
      clearSorted();
    }
    state.errorLine=0;state.activeLine=0;
    comparesOut.textContent='0';swapsOut.textContent='0';passOut.textContent='—';
    progress.value='等待运行';
  }

  /* ---------- shunting-yard lane ---------- */

  let rpnRefs=null;

  function buildRpnLane(){
    lane.replaceChildren();
    lane.classList.add('is-rpn');
    const wrap=document.createElement('div');
    wrap.className='lab-rpn';
    const queueHead=document.createElement('span');queueHead.className='lab-rpn__head';queueHead.textContent='输出队列';
    const queueBox=document.createElement('div');queueBox.className='lab-rpn__queue';
    const queueList=document.createElement('ol');queueList.className='lab-rpn__list';
    queueBox.append(queueHead,queueList);
    const stackHead=document.createElement('span');stackHead.className='lab-rpn__head';stackHead.textContent='符栈';
    const stackBox=document.createElement('div');stackBox.className='lab-rpn__stack';
    const stackList=document.createElement('ol');stackList.className='lab-rpn__list';
    stackBox.append(stackHead,stackList);
    const evalBox=document.createElement('div');evalBox.className='lab-rpn__eval';
    wrap.append(queueBox,stackBox,evalBox);
    lane.append(wrap);
    rpnRefs={queue:queueList,stack:stackList,eval:evalBox};
  }

  function rpnChip(text,className=''){
    const chip=document.createElement('li');
    chip.className=`lab-chip ${className}`.trim();
    chip.textContent=text==='*'?'×':text;
    return chip;
  }

  function addQueueChip(text,className=''){
    const chip=rpnChip(text,className);
    rpnRefs.queue.append(chip);
    chip.classList.add('is-fresh');
    return chip;
  }

  function pushStackChip(text){
    const chip=rpnChip(text,text==='('?'is-paren':'');
    rpnRefs.stack.append(chip);
    chip.classList.add('is-fresh');
    return chip;
  }

  async function moveStackChip(token){
    const chip=rpnRefs.stack.lastElementChild;
    if(!chip)return;
    const from=chip.getBoundingClientRect();
    rpnRefs.queue.append(chip);
    chip.classList.add('is-op');
    const to=chip.getBoundingClientRect();
    const dx=from.left-to.left,dy=from.top-to.top;
    chip.style.transition='none';
    chip.style.transform=`translate(${dx}px,${dy}px)`;
    void chip.offsetWidth;
    chip.style.transition='';
    chip.style.transform='';
    await wait(Math.round(300/state.speed));
    if(token!==state.cancel)return;
    chip.classList.remove('is-fresh');
  }

  async function dropParenChip(token){
    const chip=rpnRefs.stack.lastElementChild;
    if(!chip)return;
    chip.classList.add('is-fading');
    await wait(Math.round(240/state.speed));
    if(token!==state.cancel)return;
    chip.remove();
  }

  function showEval(ev){
    rpnRefs.eval.textContent=`${ev.a} ${ev.op==='*'?'×':ev.op} ${ev.b} = ${ev.r}`;
    rpnRefs.eval.classList.remove('is-active');
    void rpnRefs.eval.offsetWidth;
    rpnRefs.eval.classList.add('is-active');
  }

  function buildRpnResult(analysis){
    buildRpnLane();
    if(analysis.rpn){
      analysis.rpn.split(' ').forEach((token)=>{
        addQueueChip(token,/^[+\-*/]$/.test(token)?'is-op':'');
      });
    }
    const shownRpn=analysis.rpn?analysis.rpn.replace(/\*/g,'×'):'';
    if(analysis.evals?.length){
      const last=analysis.evals[analysis.evals.length-1];
      rpnRefs.eval.textContent=`${shownRpn?`${shownRpn} · `:''}答案 ${analysis.answer??last.r}`;
    }else if(analysis.answer!==undefined&&analysis.answer!==null){
      rpnRefs.eval.textContent=`${shownRpn?`${shownRpn} · `:''}答案 ${analysis.answer}`;
    }
  }

  function wait(ms){
    return new Promise(resolve=>setTimeout(resolve,ms));
  }

  async function animateSwap(i,j,next,token){
    if(i===j)return;
    const left=slots[i],right=slots[j];
    if(!left||!right)return;
    const leftFish=left.querySelector('.lab-fish');
    const rightFish=right.querySelector('.lab-fish');
    const distance=right.offsetLeft-left.offsetLeft;
    const span=Math.abs(j-i);
    const duration=Math.max(90,Math.round((240+Math.min(220,span*30))/state.speed));
    left.classList.add('is-swap');right.classList.add('is-swap');
    // Swap the data first, then run a FLIP: the new value in slot i starts over
    // slot j and slides back, while the new value in slot j starts over slot i.
    leftFish.style.transition='none';
    rightFish.style.transition='none';
    setSlotValue(i,next[i]);
    setSlotValue(j,next[j]);
    leftFish.style.zIndex='3';
    rightFish.style.zIndex='3';
    leftFish.style.transform=`translateX(-42%) translateX(${distance}px) translateY(-8px)`;
    rightFish.style.transform=`translateX(-42%) translateX(${-distance}px) translateY(8px)`;
    void leftFish.offsetWidth;
    leftFish.style.transition=`transform ${duration}ms cubic-bezier(.4,0,.2,1)`;
    rightFish.style.transition=`transform ${duration}ms cubic-bezier(.4,0,.2,1)`;
    leftFish.style.transform='translateX(-42%)';
    rightFish.style.transform='translateX(-42%)';
    await wait(duration);
    if(token!==state.cancel)return;
    resetTransforms();
    left.classList.remove('is-swap');right.classList.remove('is-swap');
    clearHighlights();
  }

  /* ---------- compiler messages ---------- */

  function compileHint(message){
    if(/expected ';'/i.test(message))return '这一行末尾缺少分号。';
    if(/was not declared in this scope|undeclared identifier/i.test(message))return '有变量没有声明，或者名字拼错了。';
    if(/expected primary-expression|expected expression|expected unqualified-id/i.test(message))return '这里缺一个表达式，检查运算符、括号或变量名。';
    if(/no matching function for call to 'sy_/i.test(message))return '编程台函数要按格式调用：sy_emit(数字)、sy_push(符号)、sy_pop()、sy_pair()、sy_prec(符号)、sy_eval(a, b, 符号)。';
    if(/no matching function for call to 'abyss_compare|no matching function for call to 'abyss_swap/i.test(message))return '编程台函数要按格式调用：abyss_compare(a, 10, j, minIndex) 或 abyss_swap(a, 10, i, minIndex)。';
    if(/no matching function for call to 'swap'|no matching function for call to 'swap\(/i.test(message))return 'swap 要写成 swap(a[j], a[j + 1]);，两个参数都是数组元素。';
    if(/expected '\)'|expected '\)'/i.test(message))return '括号没有配对，检查这一行的 ( 和 )。';
    if(/expected '\}' at end of input/i.test(message))return '花括号没有闭合，检查函数的 { 和 }。';
    if(/invalid operands to binary expression|invalid operands/i.test(message))return '比较或运算两边的类型不匹配。';
    if(/array subscript|subscripted value/i.test(message))return '数组下标必须是整数。';
    if(/redefinition of|redefinition/i.test(message))return '同一个名字被重复定义了。';
    if(/no member named/i.test(message))return '这里没有这个成员，检查拼写。';
    return '编译器不接受这一行，先看下面的 g++ 原文。';
  }

  function parseCompilerError(stderr){
    const gcc=/main\.cpp:(\d+):(\d+):\s*(?:fatal error|error):\s*(.+)/.exec(stderr);
    if(gcc)return {line:Number(gcc[1]),message:gcc[3].trim()};
    const msvc=/main\.cpp\((\d+)\)\s*:\s*(?:fatal error|error)\s+[A-Z]+\d+\s*:\s*(.+)/.exec(stderr);
    if(msvc)return {line:Number(msvc[1]),message:msvc[2].trim()};
    const loose=/main\.cpp:(\d+):\s*(?:fatal error|error):\s*(.+)/.exec(stderr);
    if(loose)return {line:Number(loose[1]),message:loose[2].trim()};
    return {line:0,message:''};
  }

  /* ---------- console ---------- */

  function clearConsole(){
    consoleBox.replaceChildren();
  }

  function log(kind,text,detail){
    const paragraph=document.createElement('p');
    paragraph.className=`msg-${kind}`;
    paragraph.textContent=text;
    consoleBox.append(paragraph);
    if(detail){
      const details=document.createElement('details');
      const summary=document.createElement('summary');
      summary.textContent='查看编译器原文';
      const pre=document.createElement('pre');
      pre.textContent=detail;
      details.append(summary,pre);
      consoleBox.append(details);
    }
    consoleBox.scrollTop=consoleBox.scrollHeight;
  }

  function logMeta(text){
    const paragraph=document.createElement('p');
    paragraph.className='console-meta';
    paragraph.textContent=text;
    consoleBox.append(paragraph);
    consoleBox.scrollTop=consoleBox.scrollHeight;
  }

  function setNarration(text,kind=''){
    narration.textContent=text;
    narration.classList.toggle('is-error',kind==='error');
  }

  /* ---------- UI state ---------- */

  function setBusy(busy){
    state.busy=busy;
    runButton.disabled=busy||state.replaying;
    hintButton.disabled=busy||state.hint>=algo().stages[state.stage].hints.length;
    resetButton.disabled=busy||state.replaying;
    lessonOpenButton.disabled=busy;
    answerFill.disabled=busy;
    nextButton.disabled=busy;
    input.readOnly=busy||state.replaying;
    runButton.textContent=busy?'编译中…':state.replaying?'动画播放中…':'运行 ▶';
  }

  function setReplaying(replaying){
    state.replaying=replaying;
    skipButton.hidden=!replaying;
    speedGroup.hidden=!replaying;
    runButton.disabled=replaying||state.busy;
    resetButton.disabled=replaying||state.busy;
    hintButton.disabled=replaying||state.hint>=algo().stages[state.stage].hints.length;
    lessonOpenButton.disabled=replaying;
    answerFill.disabled=replaying;
    nextButton.disabled=replaying||state.busy;
    input.readOnly=replaying||state.busy;
    runButton.textContent=replaying?'动画播放中…':'运行 ▶';
  }

  function setService(kind,text){
    state.service=kind;
    serviceLabel.textContent=text;
    serviceLabel.classList.toggle('is-ok',kind==='ok');
    serviceLabel.classList.toggle('is-off',kind==='off');
  }

  function serviceText(compiler){
    const name=(compiler?.name||'g++').replace(/\.exe$/i,'');
    const version=/(\d+\.\d+\.\d+)/.exec(compiler?.version||'')?.[1]||'';
    return `${name}${version?` ${version}`:''}`;
  }

  async function checkHealth(){
    setService('checking','检测中…');
    if(location.protocol==='file:'){
      setService('off','file:// 无法连接编译服务');
      log('warn','当前是直接双击打开的页面，浏览器不允许调用编译接口。请让老师用 node serve.mjs 启动后再打开。');
      return;
    }
    try{
      const response=await fetch('api/health',{cache:'no-store'});
      const result=await response.json();
      if(response.ok&&result.ok){
        setService('ok',serviceText(result.compiler));
      }else if(result.error==='compiler-missing'){
        setService('off','编译器未安装');
        log('warn',result.message||'服务器上找不到 g++。',result.compiler?.version||'');
      }else{
        setService('off','编译服务不可用');
        log('warn',result.message||'编译服务不可用。');
      }
    }catch{
      setService('off','未连接编译服务');
      log('warn','无法连接编译服务。请让老师用 node serve.mjs 启动页面，并确认服务器正在运行。');
    }
  }

  function updateTasks(){
    const scenario=algo();
    stageLabel.textContent=scenario.stages[state.stage].title;
    codeLabTitle.textContent=scenario.title;
    taskNodes.forEach((node,index)=>{
      const label=node.querySelector('span');
      if(label)label.textContent=scenario.stages[index]?.label||'';
      const done=index<state.stage||(index===state.stage&&state.stagePassed);
      node.classList.toggle('is-done',done);
      node.classList.toggle('is-current',index===state.stage&&!state.stagePassed);
    });
    questCount.textContent=`任务 ${state.stage+(state.stagePassed?1:0)} / ${scenario.stages.length}`;
    nextButton.hidden=!(state.stagePassed&&state.stage<scenario.stages.length-1);
  }

  function selectHint(level){
    const stageHints=algo().stages[state.stage].hints;
    state.hint=Math.max(0,Math.min(stageHints.length,level));
    if(state.hint===0){
      hintText.textContent='';
      hintText.hidden=true;
    }else{
      hintText.innerHTML=stageHints[state.hint-1];
      hintText.hidden=false;
    }
    hintButton.textContent=state.hint>=stageHints.length?'提示已用完':'提示';
    hintButton.disabled=state.hint>=stageHints.length||state.busy;
  }

  function openLesson(){
    if(!state.open)return;
    const stage=algo().stages[state.stage];
    lessonTitle.textContent=stage.lesson.title;
    lessonBody.innerHTML=stage.lesson.body;
    state.lessonOpen=true;
    lessonModal.hidden=false;
    lessonStart.focus({preventScroll:true});
  }

  function closeLesson(){
    if(!state.lessonOpen)return;
    state.lessonOpen=false;
    lessonModal.hidden=true;
    if(state.open)input.focus({preventScroll:true});
  }

  function updateAnswer(){
    answerCode.textContent=algo().stages[state.stage].reference;
    answerFold.open=false;
  }

  function fillAnswer(){
    input.value=algo().stages[state.stage].reference;
    input.setSelectionRange(0,0);
    state.errorLine=0;state.activeLine=0;
    renderHighlight();
    input.scrollTop=0;input.scrollLeft=0;syncScroll();
    answerFold.open=false;
    setNarration('标准答案已填入。对照这一步的思路，再点“运行”。');
    progress.value='等待运行';
    input.focus({preventScroll:true});
  }

  function advanceStage(){
    const scenario=algo();
    if(state.stage>=scenario.stages.length-1)return;
    state.stage++;
    state.stagePassed=false;
    state.hint=0;
    state.errorLine=0;state.activeLine=0;
    nextButton.hidden=true;
    updateTasks();
    resetLane();
    renderHighlight();
    selectHint(0);
    updateAnswer();
    clearConsole();
    log('info',`第 ${state.stage+1} 步：${scenario.stages[state.stage].title}。`);
    setNarration(`第 ${state.stage+1} 步：${scenario.stages[state.stage].title}。`);
    progress.value='等待运行';
    closeButton.textContent='返回';
    openLesson();
  }

  function showSuccess(run){
    if(!run)return;
    const scenario=algo();
    state.successOpen=true;
    successTitle.textContent=scenario.success.title;
    successText.textContent=scenario.success.text;
    successNote.textContent=scenario.success.note;
    successCompares.textContent=String(run.comparisons??run.emits);
    successSwaps.textContent=String(run.swaps??run.pops);
    successStatLabels[0].textContent=scenario.stats?.[0]||'次比较';
    successStatLabels[1].textContent=scenario.stats?.[1]||'次交换';
    successModal.hidden=false;
    successReturn.focus({preventScroll:true});
  }

  function closeSuccess(){
    if(!state.successOpen)return;
    state.successOpen=false;
    successModal.hidden=true;
    if(state.open)input.focus({preventScroll:true});
  }

  async function replayLast(){
    if(!state.lastRun||state.replaying)return;
    closeSuccess();
    const token=++state.cancel;
    setReplaying(true);
    progress.value='准备播放…';
    await algo().replay(state.lastRun,token);
    if(token!==state.cancel){setReplaying(false);return;}
    setReplaying(false);
    if(algo().laneKind==='rpn')buildRpnResult(state.lastRun);
    else buildLane(state.lastRun.final);
    showSuccess(state.lastRun);
  }

  /* ---------- running ---------- */

  function fail(message,line=0,detail=''){
    if(line)state.errorLine=line;
    state.activeLine=0;state.activeKind='';
    renderHighlight();
    scrollToLine(line);
    setNarration(message,'error');
    progress.value='未通过';
    log('error',message,detail);
    if(state.hint<algo().stages[state.stage].hints.length)selectHint(state.hint+1);
  }

  const BUBBLE_COMPARE_BASE=260;
  const COMPARE_GAP=110;
  const SELECTION_COMPARE_BASE=190;
  const SELECTION_COMPARE_GAP=70;

  async function replayBubble(analysis,token){
    const steps=analysis.steps,final=analysis.final;
    buildLane(steps[0].values);
    resetTransforms();
    clearSorted();
    const total=steps.length;
    let swaps=0;
    for(let index=0;index<total;index++){
      if(token!==state.cancel||state.skip)break;
      const step=steps[index];
      const next=index+1<total?steps[index+1].values:final;
      setPair(step.j);
      state.activeKind='compare';
      state.activeLine=state.lines.compare;
      renderHighlight();
      scrollToLine(state.activeLine);
      progress.value=`比较 ${index+1} / ${total}`;
      comparesOut.textContent=String(index+1);
      passOut.textContent=`${index+1}/${total}`;
      await wait(Math.round(BUBBLE_COMPARE_BASE/state.speed));
      if(token!==state.cancel||state.skip)break;
      const changed=changedIndices(step.values,next);
      if(changed.length){
        swaps++;
        swapsOut.textContent=String(swaps);
        state.activeKind='swap';
        state.activeLine=state.lines.swap||state.lines.compare;
        renderHighlight();
        await animateSwap(step.j,step.j+1,next,token);
      }
      clearHighlights();
      if(token!==state.cancel||state.skip)break;
      await wait(Math.round(COMPARE_GAP/state.speed));
    }
    if(token!==state.cancel&&state.skip)buildLane(final);
    progress.value='排序完成';
    return swaps;
  }

  async function replaySelection(analysis,token){
    const events=analysis.events,final=analysis.final;
    buildLane(FISH);
    resetTransforms();
    clearSorted();
    const totalComparisons=analysis.comparisons||events.filter((event)=>event.type==='cmp').length;
    const totalSwaps=analysis.swaps||events.filter((event)=>event.type==='swap').length;
    let arr=[...FISH],comparisons=0,swaps=0;
    for(let index=0;index<events.length;index++){
      if(token!==state.cancel||state.skip)break;
      const event=events[index];
      if(event.type==='cmp'){
        comparisons++;
        setPairAt(event.i,event.min);
        state.activeKind='compare';
        state.activeLine=state.lines.compare;
        renderHighlight();
        scrollToLine(state.activeLine);
        progress.value=`比较 ${comparisons} / ${totalComparisons}`;
        comparesOut.textContent=String(comparisons);
        passOut.textContent=`${comparisons}/${totalComparisons}`;
        await wait(Math.round(SELECTION_COMPARE_BASE/state.speed));
        clearHighlights();
        if(token!==state.cancel||state.skip)break;
        await wait(Math.round(SELECTION_COMPARE_GAP/state.speed));
      }else{
        [arr[event.i],arr[event.j]]=[arr[event.j],arr[event.i]];
        swaps++;
        swapsOut.textContent=String(swaps);
        setSorted(swaps);
        state.activeKind='swap';
        state.activeLine=state.lines.swap||state.lines.compare;
        renderHighlight();
        scrollToLine(state.activeLine);
        progress.value=`交换 ${swaps} / ${totalSwaps}`;
        await animateSwap(event.i,event.j,arr,token);
        clearHighlights();
        if(token!==state.cancel||state.skip)break;
        await wait(Math.round(COMPARE_GAP/state.speed));
      }
    }
    if(token!==state.cancel&&state.skip)buildLane(final);
    if(analysis.swaps===N-1)setSorted(N);
    progress.value='排序完成';
    return swaps;
  }

  async function replaySy(analysis,token){
    buildRpnLane();
    const events=analysis.events||[];
    const evals=analysis.evals||[];
    let emits=0,pops=0;
    for(let index=0;index<events.length;index++){
      if(token!==state.cancel||state.skip)break;
      const event=events[index];
      if(event.type==='emit'){
        emits++;
        addQueueChip(String(event.value));
        state.activeKind='compare';
        state.activeLine=lineOf(/sy_emit\s*\(/);
        renderHighlight();
        progress.value=`入队 ${emits} / ${analysis.emits??events.length}`;
        comparesOut.textContent=String(emits);
        passOut.textContent=`${index+1}/${events.length}`;
        await wait(Math.round(190/state.speed));
      }else if(event.type==='push'){
        pushStackChip(event.op);
        state.activeKind='compare';
        state.activeLine=lineOf(/sy_push\s*\(/);
        renderHighlight();
        progress.value=`压栈 · 第 ${index+1} / ${events.length} 步`;
        passOut.textContent=`${index+1}/${events.length}`;
        await wait(Math.round(190/state.speed));
      }else if(event.type==='pop'){
        pops++;
        swapsOut.textContent=String(pops);
        state.activeKind='swap';
        state.activeLine=lineOf(/sy_pop\s*\(/)||state.activeLine;
        renderHighlight();
        progress.value=`弹栈 · 第 ${index+1} / ${events.length} 步`;
        await moveStackChip(token);
      }else{
        state.activeLine=lineOf(/sy_pair\s*\(/)||state.activeLine;
        renderHighlight();
        progress.value=`括号配对 · 第 ${index+1} / ${events.length} 步`;
        await dropParenChip(token);
      }
      if(token!==state.cancel||state.skip)break;
    }
    if(token!==state.cancel&&state.skip){
      buildRpnResult(analysis);
      progress.value='转换完成';
      return pops;
    }
    for(const ev of evals){
      if(token!==state.cancel||state.skip)break;
      showEval(ev);
      state.activeKind='swap';
      state.activeLine=lineOf(/sy_eval\s*\(/)||state.activeLine;
      renderHighlight();
      progress.value='后缀求值';
      await wait(Math.round(430/state.speed));
    }
    if(!evals.length&&analysis.rpn)rpnRefs.eval.textContent=`后缀 ${analysis.rpn.replace(/\*/g,'×')}`;
    progress.value='转换完成';
    return pops;
  }

  async function run(){
    if(state.busy||state.replaying)return;
    const code=input.value;
    const check=algo().validate(code);
    if(!check.ok){fail(check.message,check.line);return;}
    state.cancel++;
    state.skip=false;
    state.completed=false;
    state.errorLine=0;state.activeLine=0;
    clearConsole();
    resetLane();
    setBusy(true);
    setNarration('g++ 正在编译你的程序…');
    progress.value='编译中…';
    log('info',`已提交 ${code.split('\n').length} 行代码。`);
    const started=performance.now();
    try{
      const response=await fetch('api/compile',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({code:`${algo().prologue}\n#line 1 "main.cpp"\n${code}\n`}),
      });
      const result=await response.json().catch(()=>null);
      const elapsed=Math.round(performance.now()-started);
      if(!state.open)return;
      if(!result){
        fail('编译服务没有返回结果。稍后重试，或让老师检查服务器。');
        return;
      }
      if(!response.ok){
        fail(result.message||`编译服务返回 ${response.status}。稍后重试。`);
        return;
      }
      if(!result.ok){
        if(result.compiler?.ok)setService('ok',serviceText(result.compiler));
        if(result.error==='compiler-missing'){
          setService('off','编译器未安装');
          fail('服务器上找不到 g++。请老师安装编译器后重启服务。',0,result.message||'');
          return;
        }
        if(result.error==='compile-timeout'){
          fail(result.message||'编译超时，可能是代码结构异常。');
          return;
        }
        if(result.stage==='compile'){
          const raw=result.compile?.stderr||result.compile?.stdout||'';
          const parsed=parseCompilerError(raw);
          const hint=compileHint(parsed.message);
          fail(parsed.line?`第 ${parsed.line} 行没有通过编译：${hint}`:`编译没有通过：${hint}`,parsed.line,raw);
          return;
        }
        fail(result.message||'运行失败。请稍后重试。');
        return;
      }
      if(result.compiler){
        setService('ok',serviceText(result.compiler));
      }
      logMeta(`${result.compiler?.name||'g++'} 编译 ${result.compile?.duration??'?'}ms · 运行 ${result.run?.duration??'?'}ms · 往返 ${elapsed}ms`);
      const stdout=result.run?.stdout||'';
      if(result.run?.timedOut){
        fail('程序运行超过 3 秒。检查两层循环是否都能正常结束。');
        return;
      }
      const analysed=algo().analyse(result,state.stage);
      if(result.run?.code!==0){
        if(analysed&&!analysed.ok&&(analysed.hardError||/ABYSS_(?:BOUNDS|TOOMANY)/.test(stdout))){
          fail(analysed.message,analysed.line||0);
        }else if(stdout.includes('ABYSS_TOOMANY')){
          fail('轨迹超过 400 次操作，循环可能没有正常结束。');
        }else{
          fail(`程序异常退出（exit code ${result.run?.code}）。`,0,result.run?.stderr||'');
        }
        return;
      }
      if(!analysed.ok){
        fail(analysed.message,analysed.line||0);
        return;
      }
      if(algo().laneKind!=='rpn'){
        state.lines.compare=lineOf(algo().linePatterns.compare,mainStartLine());
        state.lines.swap=lineOf(algo().linePatterns.swap,state.lines.compare||0)||state.lines.compare;
      }
      if(!state.open)return;
      const scenario=algo();
      const finalStage=state.stage===scenario.stages.length-1;
      const readoutA=analysed.comparisons??analysed.emits;
      const readoutB=analysed.swaps??analysed.pops;
      const isRpn=scenario.laneKind==='rpn';
      if(finalStage){
        setBusy(false);
        setReplaying(true);
        state.cancel++;
        const token=state.cancel;
        setNarration(isRpn?'编译通过，播放中缀到后缀的完整转换。':'编译通过，鱼群开始按你的程序排序。');
        progress.value='准备播放…';
        log('ok',isRpn?`编译通过：入队 ${readoutA} 次，弹栈 ${readoutB} 次。`:`编译通过：${readoutA} 次比较，${readoutB} 次交换。`);
        await scenario.replay(analysed,token);
        if(token!==state.cancel){setReplaying(false);return;}
        setReplaying(false);
        if(isRpn)buildRpnResult(analysed);else buildLane(analysed.final);
        clearHighlights();
        state.completed=true;
        state.stagePassed=true;
        updateTasks();
        progress.value=isRpn?'转换完成':'排序完成';
        comparesOut.textContent=String(readoutA);
        swapsOut.textContent=String(readoutB);
        passOut.textContent='完成';
        setNarration(isRpn
          ?`程序通过。中缀已经转成后缀 ${analysed.rpn}，并求出 ${analysed.answer}。`
          :`程序通过。${analysed.comparisons} 次比较、${analysed.swaps} 次交换，鱼群已经按体型排好。`);
        log('ok',isRpn?`后缀：${analysed.rpn} · 答案：${analysed.answer}`:`最终顺序：${analysed.final.join(' ')}`);
        if(state.algorithm==='bubble'&&analysed.comparisons>N*(N-1)/2){
          log('warn',`提示：每轮可以少比较尾部已经排好的鱼。内层循环写成 j < N - 1 - i，比较次数会降到 ${N*(N-1)/2} 次。`);
        }
        closeButton.textContent='完成';
        closeButton.classList.add('is-done');
        state.lastRun=analysed;
        window.AbyssCourse?.completePuzzle(scenario.completionId);
        showSuccess(state.lastRun);
        return;
      }
      state.stagePassed=true;
      updateTasks();
      const replayable=(analysed.steps?.length||analysed.events?.length||0)>0;
      if(replayable){
        setBusy(false);
        setReplaying(true);
        state.cancel++;
        const token=state.cancel;
        setNarration('这一步通过，开始回放。');
        progress.value='准备播放…';
        log('ok',isRpn?`第 ${state.stage+1} 步通过：入队 ${readoutA} 次，弹栈 ${readoutB} 次。`:`第 ${state.stage+1} 步通过：${analysed.comparisons} 次比较，${analysed.swaps} 次交换。`);
        await scenario.replay(analysed,token);
        if(token!==state.cancel){setReplaying(false);return;}
        setReplaying(false);
        if(isRpn)buildRpnResult(analysed);else buildLane(analysed.final);
        clearHighlights();
      }else{
        if(isRpn)buildRpnResult(analysed);else buildLane(FISH);
      }
      setBusy(false);
      progress.value=`第 ${state.stage+1} 步通过`;
      comparesOut.textContent=String(readoutA);
      swapsOut.textContent=String(readoutB);
      passOut.textContent='通过';
      setNarration(`第 ${state.stage+1} 步通过。点“下一步”继续。`);
      log('ok',`第 ${state.stage+1} 步通过。`);
      nextButton.hidden=false;
      nextButton.disabled=false;
      nextButton.focus({preventScroll:true});
    }catch(error){
      fail('无法连接编译服务。确认页面是用 node serve.mjs 启动的，并且服务器上已安装 g++。',0,String(error?.message||error));
    }finally{
      if(!state.replaying)setBusy(false);
    }
  }

  /* ---------- open / close ---------- */

  function setStarterCaret(){
    const marker=input.value.indexOf('// 第');
    if(marker>=0){
      const end=input.value.indexOf('\n',marker);
      const position=end>=0?end+1:marker;
      input.setSelectionRange(position,position);
      scrollToLine(input.value.slice(0,position).split('\n').length);
    }else{
      input.setSelectionRange(0,0);
    }
  }

  function open(algorithm='bubble'){
    if(state.open)return;
    const next=['bubble','selection','shunting'].includes(algorithm)?algorithm:'bubble';
    if(state.algorithm!==next){
      state.algorithm=next;
      state.stage=0;
      state.stagePassed=false;
      state.initialized=false;
      state.lessonSeen=false;
      state.completed=false;
      state.hint=0;
      state.lastRun=null;
      state.errorLine=0;state.activeLine=0;
      state.lines={compare:0,swap:0};
    }
    state.open=true;
    state.cancel++;
    state.skip=false;
    state.errorLine=0;state.activeLine=0;
    panel.hidden=false;
    document.body.classList.add('code-lab-open');
    codeLabTitle.textContent=algo().title;
    prologueCode.textContent=algo().prologue;
    prologueFold.open=false;
    const readout=algo().readout||['比较','交换','进度'];
    readoutSpans.forEach((span,index)=>span.childNodes[0].nodeValue=`${readout[index]} `);
    if(!state.initialized){
      input.value=algo().stages[state.stage].starter;
      setStarterCaret();
      state.initialized=true;
    }
    resetLane();
    renderHighlight();
    updateTasks();
    selectHint(state.hint);
    updateAnswer();
    setReplaying(false);
    clearConsole();
    log('info',`第 ${state.stage+1} 步：${algo().stages[state.stage].title}。`);
    setNarration(`第 ${state.stage+1} 步：${algo().stages[state.stage].title}。`);
    progress.value='等待运行';
    closeButton.textContent='返回';
    closeButton.classList.remove('is-done');
    checkHealth();
    if(!state.lessonSeen){
      state.lessonSeen=true;
      openLesson();
    }else{
      setTimeout(()=>input.focus({preventScroll:true}),80);
    }
  }

  function close(){
    if(!state.open)return;
    state.cancel++;
    state.skip=false;
    state.open=false;
    closeSuccess();
    closeLesson();
    panel.hidden=true;
    document.body.classList.remove('code-lab-open');
    setReplaying(false);
    setBusy(false);
    window.dispatchEvent(new CustomEvent('abyss:codelab-close'));
  }

  /* ---------- input wiring ---------- */

  input.addEventListener('input',()=>{
    state.errorLine=0;state.activeLine=0;
    renderHighlight();
    updateTasks();
  });
  input.addEventListener('scroll',syncScroll,{passive:true});
  input.addEventListener('keydown',(event)=>{
    if(event.key==='Tab'&&!event.shiftKey&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
      event.preventDefault();
      const start=input.selectionStart,end=input.selectionEnd;
      input.setRangeText('  ',start,end,'end');
      state.errorLine=0;state.activeLine=0;
      renderHighlight();
      updateTasks();
      return;
    }
    if(event.key==='Enter'&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
      event.preventDefault();
      const start=input.selectionStart;
      const before=input.value.slice(0,start);
      const lineStart=before.lastIndexOf('\n')+1;
      const indent=/^[ \t]*/.exec(input.value.slice(lineStart))[0];
      const extra=/\{\s*$/.test(before)?'  ':'';
      input.setRangeText(`\n${indent}${extra}`,start,input.selectionEnd,'end');
      state.errorLine=0;state.activeLine=0;
      renderHighlight();
      updateTasks();
      return;
    }
    if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){
      event.preventDefault();
      run();
    }
  });

  document.addEventListener('keydown',(event)=>{
    if(!state.open)return;
    if(event.key==='Escape'){
      event.preventDefault();
      event.stopPropagation();
      if(state.successOpen){closeSuccess();return;}
      if(state.lessonOpen){closeLesson();return;}
      close();
    }
  },true);

  runButton.addEventListener('click',run);
  closeButton.addEventListener('click',close);
  skipButton.addEventListener('click',()=>{state.skip=true;});
  hintButton.addEventListener('click',()=>selectHint(state.hint+1));
  nextButton.addEventListener('click',advanceStage);
  lessonOpenButton.addEventListener('click',openLesson);
  lessonStart.addEventListener('click',closeLesson);
  lessonCloseButton.addEventListener('click',closeLesson);
  answerFill.addEventListener('click',fillAnswer);
  successReturn.addEventListener('click',close);
  successReplay.addEventListener('click',replayLast);
  successCloseButton.addEventListener('click',closeSuccess);
  lessonModal.addEventListener('click',(event)=>{if(event.target===lessonModal)closeLesson();});
  successModal.addEventListener('click',(event)=>{if(event.target===successModal)closeSuccess();});
  speedButtons.forEach((button)=>{
    button.addEventListener('click',()=>{
      state.speed=Number(button.dataset.speed)||1;
      speedButtons.forEach((candidate)=>candidate.setAttribute('aria-pressed',String(candidate===button)));
    });
  });

  let resetArmed=false,resetTimer=0;
  resetButton.addEventListener('click',()=>{
    if(!resetArmed){
      resetArmed=true;
      resetButton.textContent='再点一次清空';
      clearTimeout(resetTimer);
      resetTimer=setTimeout(()=>{resetArmed=false;resetButton.textContent='清空';},2600);
      return;
    }
    resetArmed=false;
    clearTimeout(resetTimer);
    resetButton.textContent='清空';
    state.cancel++;
    input.value=algo().stages[state.stage].starter;
    setStarterCaret();
    state.errorLine=0;state.activeLine=0;state.completed=false;
    state.stagePassed=false;
    state.hint=0;
    nextButton.hidden=true;
    resetLane();
    renderHighlight();
    updateTasks();
    selectHint(0);
    updateAnswer();
    clearConsole();
    log('info',`已恢复第 ${state.stage+1} 步的起点。`);
    setNarration(`第 ${state.stage+1} 步：${algo().stages[state.stage].title}。`);
    progress.value='等待运行';
    closeButton.textContent='返回';
    closeButton.classList.remove('is-done');
    input.focus({preventScroll:true});
  });

  window.AbyssCodeLab={open,close,isOpen:()=>state.open};

  // Teacher shortcut for demos and automated checks. Normal flow still comes
  // from the manual trial in the 3D tablet.
  const lab=new URLSearchParams(location.search).get('lab');
  if(lab==='bubble'||lab==='selection'||lab==='shunting'){
    window.addEventListener('load',()=>setTimeout(()=>open(lab),500));
  }
})();
