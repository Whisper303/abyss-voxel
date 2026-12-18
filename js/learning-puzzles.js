/* Small, deterministic lesson rules. The scene owns the 3D fish and coral;
 * these classes only decide which interaction is valid and when a lesson ends. */

// The manual phase deliberately starts small, then grows past what clicking can
// finish. Stage 2 uses the same ten fish the programming trial receives; keep
// the two in sync so the story carries over.
const BUBBLE_STAGES = Object.freeze([
  Object.freeze({values:Object.freeze([5,1,4,2,6,3])}),
  Object.freeze({values:Object.freeze([10,9,8,7,6,5,4,3,2,1]),swapLimit:20}),
]);

class BubbleSortChallenge {
  constructor(stages=BUBBLE_STAGES){
    this.stages=stages.map(stage=>({values:[...stage.values],swapLimit:stage.swapLimit??Infinity}));
    this.reset();
  }
  get stage(){return this.stages[this.stageIndex]||null;}
  get swapLimit(){return this.stage?.swapLimit??Infinity;}
  get swapsLeft(){return this.swapLimit===Infinity?Infinity:Math.max(0,this.swapLimit-this.swaps);}
  reset(){this.loadStage(0);}
  loadStage(index){
    this.stageIndex=Math.max(0,Math.min(this.stages.length-1,index));
    this.initial=[...this.stage.values];
    this.values=[...this.initial];
    this.pass=0;this.cursor=0;this.selected=null;
    this.comparisons=0;this.swaps=0;this.done=false;this.exhausted=false;
  }
  get pair(){return this.done||this.exhausted?null:[this.cursor,this.cursor+1];}
  choose(slot){
    if(this.done)return {kind:'done'};
    if(this.exhausted)return {kind:'exhausted'};
    if(!Number.isInteger(slot)||slot<0||slot>=this.values.length)return {kind:'invalid'};
    if(this.selected===null){
      if(slot!==this.cursor)return {kind:'wrong-first',pair:this.pair};
      this.selected=slot;return {kind:'selected',pair:this.pair};
    }
    if(slot===this.selected){this.selected=null;return {kind:'cancelled'};}
    if(slot!==this.cursor+1)return {kind:'wrong-second',pair:this.pair};
    const left=this.values[this.cursor],right=this.values[this.cursor+1];
    const swapped=left>right;
    if(swapped){
      if(this.swaps>=this.swapLimit){
        this.selected=null;this.exhausted=true;
        return {kind:'budget',pair:this.pair};
      }
      [this.values[this.cursor],this.values[this.cursor+1]]=[right,left];
      this.swaps++;
    }
    this.selected=null;this.comparisons++;this.cursor++;
    let roundComplete=false;
    if(this.cursor>=this.values.length-this.pass-1){
      this.pass++;this.cursor=0;roundComplete=true;
      this.done=this.values.every((value,index)=>index===0||this.values[index-1]<=value);
    }
    // The quota is the teaching device: the moment it runs out mid-pass, the
    // tablet stops accepting clicks and offers the programming trial instead.
    const budgetOut=!this.done&&this.swaps>=this.swapLimit;
    if(budgetOut)this.exhausted=true;
    return {kind:'compared',left,right,swapped,roundComplete,done:this.done,budgetOut,pass:this.pass,pair:this.pair};
  }
}

// Selection sort's manual phase is deliberately short: three rounds are enough
// to establish "scan the unsorted remainder, then move its smallest fish to the
// front". The rest is handed to the programming trial.
const SELECTION_VALUES = Object.freeze([8,3,5,1,7,2,6,4]);

class SelectionSortChallenge {
  constructor(values=SELECTION_VALUES,goal=3){
    this.initial=[...values];
    this.goal=goal;
    this.reset();
  }
  reset(){
    this.values=[...this.initial];
    this.boundary=0;this.rounds=0;this.wrong=0;this.done=false;
  }
  get remaining(){return this.values.length-this.boundary;}
  get manualDone(){return this.rounds>=this.goal||this.boundary>=this.values.length-1;}
  minIndex(){
    let best=this.boundary;
    for(let index=this.boundary+1;index<this.values.length;index++)if(this.values[index]<this.values[best])best=index;
    return best;
  }
  pick(slot){
    if(this.manualDone)return {kind:'done'};
    if(!Number.isInteger(slot)||slot<this.boundary||slot>=this.values.length)return {kind:'invalid'};
    const min=this.minIndex(),value=this.values[slot];
    if(slot!==min){this.wrong++;return {kind:'wrong',value};}
    const displaced=this.values[this.boundary];
    [this.values[this.boundary],this.values[slot]]=[this.values[slot],this.values[this.boundary]];
    this.boundary++;this.rounds++;
    const done=this.manualDone;
    if(done)this.done=true;
    return {kind:'correct',value,displaced,boundary:this.boundary,rounds:this.rounds,remaining:this.remaining,done};
  }
}

// Two-stack expression walk. The expression is deliberately fixed so the
// student focuses on one precedence decision: * is higher than +.
const EXPRESSION_TOKENS = Object.freeze([
  Object.freeze({kind:'operand',value:3}),
  Object.freeze({kind:'operator',value:'+'}),
  Object.freeze({kind:'operand',value:4}),
  Object.freeze({kind:'operator',value:'*'}),
  Object.freeze({kind:'operand',value:5}),
]);
const EXPRESSION_PRECEDENCE = Object.freeze({'+':1,'-':1,'*':2,'/':2});

class ExpressionStackChallenge {
  constructor(tokens=EXPRESSION_TOKENS,variable='a'){
    this.tokens=tokens.map((token)=>({...token}));
    this.variable=variable;
    this.reset();
  }
  reset(){
    this.index=0;
    this.operands=[];
    this.operators=[];
    this.value=null;
    this.done=false;
    this.steps=[];
    this.lastResult=null;
  }
  get next(){return this.tokens[this.index]||null;}
  get expression(){return `${this.variable} = ${this.tokens.map((token)=>token.value).join(' ')}`;}
  get top(){return this.operators[this.operators.length-1]||null;}
  // Every token is read, no operator is waiting and exactly one value remains:
  // the walk is over and only the final store() is left.
  get finished(){return !this.done&&!this.next&&this.operators.length===0&&this.operands.length===1;}
  get result(){return this.operands[0];}
  push(){
    if(this.done)return {kind:'done'};
    const token=this.next;
    if(!token)return {kind:'end'};
    if(token.kind==='operand'){
      this.operands.push(token.value);
      this.steps.push({kind:'operand',value:token.value});
      this.index++;
      return {kind:'operand',value:token.value};
    }
    if(this.top&&EXPRESSION_PRECEDENCE[this.top]>=EXPRESSION_PRECEDENCE[token.value]){
      return {kind:'need-reduce',top:this.top,operator:token.value};
    }
    const previousTop=this.top;
    this.operators.push(token.value);
    this.steps.push({kind:'operator',value:token.value});
    this.index++;
    return {kind:'operator',value:token.value,top:previousTop};
  }
  reduce(){
    if(this.done)return {kind:'done'};
    if(!this.operators.length)return {kind:'no-operator'};
    const next=this.next;
    if(next&&next.kind==='operator'&&EXPRESSION_PRECEDENCE[next.value]>EXPRESSION_PRECEDENCE[this.top]){
      return {kind:'too-early',top:this.top,operator:next.value};
    }
    if(next&&next.kind==='operand')return {kind:'operand-waiting',operand:next.value};
    const operator=this.operators.pop();
    if(this.operands.length<2)return {kind:'missing'};
    const right=this.operands.pop();
    const left=this.operands.pop();
    const result=operator==='+'?left+right:operator==='-'?left-right:operator==='*'?left*right:left/right;
    this.operands.push(result);
    this.lastResult={operator,left,right,result};
    this.steps.push({kind:'reduce',...this.lastResult});
    return {kind:'reduce',...this.lastResult};
  }
  store(){
    if(this.done)return {kind:'done'};
    if(this.next)return {kind:'not-finished'};
    if(this.operators.length)return {kind:'operators-left'};
    if(this.operands.length!==1)return {kind:'not-ready'};
    this.value=this.operands[0];
    this.done=true;
    this.steps.push({kind:'store',value:this.value});
    return {kind:'stored',value:this.value};
  }
}

// Shunting-yard manual walk: infix -> postfix with one output queue and one
// operator stack. Stage 1 (3*4+5) teaches the precedence pop rule, stage 2
// ((3+4)*5) adds parentheses. Every wrong move is blocked with a guidance
// kind, the same guided style as the shallow expression walk.
const SY_STAGES = Object.freeze([
  Object.freeze([
    Object.freeze({kind:'num',value:3}),
    Object.freeze({kind:'op',value:'*'}),
    Object.freeze({kind:'num',value:4}),
    Object.freeze({kind:'op',value:'+'}),
    Object.freeze({kind:'num',value:5}),
  ]),
  Object.freeze([
    Object.freeze({kind:'lp',value:'('}),
    Object.freeze({kind:'num',value:3}),
    Object.freeze({kind:'op',value:'+'}),
    Object.freeze({kind:'num',value:4}),
    Object.freeze({kind:'rp',value:')'}),
    Object.freeze({kind:'op',value:'*'}),
    Object.freeze({kind:'num',value:5}),
  ]),
]);

class ShuntingYardChallenge {
  constructor(stages=SY_STAGES){
    this.stages=stages.map(stage=>stage.map(token=>({...token})));
    this.reset();
  }
  reset(){this.loadStage(0);}
  loadStage(index){
    this.stageIndex=Math.max(0,Math.min(this.stages.length-1,index));
    this.tokens=this.stages[this.stageIndex];
    this.index=0;this.output=[];this.operators=[];this.done=false;this.steps=[];
  }
  get next(){return this.tokens[this.index]||null;}
  get top(){return this.operators[this.operators.length-1]||null;}
  // Every token is read and the operator stack is empty: the conversion is
  // over and the final postfix sits in the output queue.
  get finished(){return !this.done&&!this.next&&this.operators.length===0;}
  prec(op){return op==='*'||op==='/'?2:1;}
  // Walks the current output queue with a single value stack; used only for
  // the completion display, never mid-walk.
  evalTrail(){
    const stack=[],trail=[];
    for(const token of this.output){
      if(token.kind==='num'){stack.push(token.value);continue;}
      const right=stack.pop(),left=stack.pop();
      const value=token.value==='*'?left*right:token.value==='+'?left+right:token.value==='-'?left-right:left/right;
      stack.push(value);
      trail.push(`${left} ${token.value} ${right} = ${value}`);
    }
    return {result:stack[0],trail};
  }
  number(){
    if(this.done)return {kind:'done'};
    const token=this.next;
    if(!token)return {kind:'end'};
    if(token.kind!=='num')return {kind:'not-number',token};
    this.output.push(token);
    this.index++;
    return {kind:'number',value:token.value};
  }
  pushOperator(){
    if(this.done)return {kind:'done'};
    const token=this.next;
    if(!token)return {kind:'end'};
    if(token.kind==='num')return {kind:'number-first',value:token.value};
    if(token.kind==='rp')return {kind:'paren-first'};
    if(token.kind==='lp'){
      this.operators.push('(');
      this.index++;
      return {kind:'lp'};
    }
    // The precedence rule: an incoming operator must not jump ahead of a
    // higher-or-equal one that is already waiting on the stack.
    if(this.top&&this.top!=='('&&this.prec(this.top)>=this.prec(token.value)){
      return {kind:'need-pop',top:this.top,operator:token.value};
    }
    this.operators.push(token.value);
    this.index++;
    return {kind:'operator',value:token.value};
  }
  pop(){
    if(this.done)return {kind:'done'};
    if(!this.operators.length)return {kind:'empty'};
    const token=this.next;
    if(this.top==='('){
      if(token&&token.kind==='rp'){
        this.operators.pop();
        this.index++;
        return {kind:'pair'};
      }
      return {kind:'paren-stuck'};
    }
    if(token){
      if(token.kind==='num')return {kind:'operand-waiting',value:token.value};
      if(token.kind==='lp')return {kind:'operand-missing'};
      if(token.kind==='op'&&this.prec(token.value)>this.prec(this.top)){
        return {kind:'too-early',top:this.top,operator:token.value};
      }
    }
    const op=this.operators.pop();
    this.output.push({kind:'op',value:op});
    this.steps.push({kind:'pop',value:op});
    return {kind:'popped',value:op,next:token?token.value:null};
  }
}

// Restored alongside the expression level: the shallow logic gate uses this.
class CoralLogicChallenge {
  constructor(){
    this.stages=[
      {gate:'AND',target:1,initial:[0,0],hint:'两簇输入珊瑚都亮，输出才会亮。'},
      {gate:'OR',target:0,initial:[1,1],hint:'至少一簇亮，输出就亮；怎样让输出熄灭？'},
      {gate:'NOT',target:1,initial:[1,0],hint:'反相门会把输入 1 变为 0，把 0 变为 1。'},
    ];
    this.reset();
  }
  reset(){this.stageIndex=0;this.inputs=[...this.stages[0].initial];this.done=false;}
  get stage(){return this.stages[this.stageIndex]||null;}
  get output(){
    if(!this.stage)return 0;
    const [a,b]=this.inputs;
    return this.stage.gate==='AND'?Number(a===1&&b===1):this.stage.gate==='OR'?Number(a===1||b===1):Number(a===0);
  }
  toggle(input){
    if(this.done||!Number.isInteger(input)||input<0||input>1||this.stage.gate==='NOT'&&input===1)return false;
    this.inputs[input]=1-this.inputs[input];return true;
  }
  submit(){
    if(this.done)return {kind:'done'};
    if(this.output!==this.stage.target)return {kind:'incorrect',output:this.output,target:this.stage.target};
    const solved=this.stage.gate;
    this.stageIndex++;
    if(this.stageIndex===this.stages.length){this.done=true;return {kind:'complete',solved};}
    this.inputs=[...this.stage.initial];
    return {kind:'next',solved,stage:this.stage.gate};
  }
}
