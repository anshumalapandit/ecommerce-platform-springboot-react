import test from "node:test";
import assert from "node:assert/strict";
import {budgetPlannerReducer as reduce, loadBudgetPlanner, persistBudgetPlanner, plannerOwnerId} from "../src/store/reducers/budgetPlannerReducer.js";

const customer = {id:7,roles:["ROLE_USER"]};
const seller = {id:8,roles:["ROLE_SELLER"]};
const plan = {mode:"ai",budget:1000,items:[{productId:1}]};
const storage = () => {
    let values = new Map();
    return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
};
const guest = () => loadBudgetPlanner(storage(), "guest");

test("guests have a planner session, but management accounts do not", () => {
    assert.equal(plannerOwnerId(null), "guest");
    assert.equal(plannerOwnerId(customer), 7);
    assert.equal(plannerOwnerId(seller), null);
});

test("guest preview is kept during navigation and cannot be reset by clear plan in the UI", () => {
    let state=reduce(guest(),{type:"PLANNER_EDIT",ownerId:"guest",payload:{needs:"makeup",budget:"1000"}});
    state=reduce(state,{type:"PLANNER_START",ownerId:"guest",requestId:"one"});
    state=reduce(state,{type:"PLANNER_SUCCESS",ownerId:"guest",requestId:"one",payload:plan,plannedNeeds:"makeup"});
    assert.equal(state.trialUsed,true);
    assert.deepEqual(state.result,plan);
    const cache=storage();
    persistBudgetPlanner(cache,state,"guest");
    assert.deepEqual(loadBudgetPlanner(cache,"guest").result,plan);
    state=reduce(state,{type:"PLANNER_CLEAR",ownerId:"guest"});
    assert.equal(state.result,null);
    assert.equal(state.trialUsed,true);
    persistBudgetPlanner(cache,state,"guest");
    assert.equal(loadBudgetPlanner(cache,"guest").trialUsed,true);
});

test("login migrates guest plan into a customer but never a seller", () => {
    const old={...guest(),needs:"makeup",budget:"1000",result:plan,plannedNeeds:"makeup",trialUsed:true};
    const next=reduce(old,{type:"LOGIN_USER",payload:customer,guestPlanner:old});
    assert.equal(next.ownerId,7);
    assert.deepEqual(next.result,plan);
    assert.equal(next.trialUsed,false);
    assert.equal(reduce(old,{type:"LOGIN_USER",payload:seller,guestPlanner:old}).result,null);
    assert.equal(reduce(next,{type:"LOG_OUT"}).result,null);
});

test("server denial marks the trial used; late denied response cannot overwrite another request", () => {
    let state=reduce(guest(),{type:"PLANNER_START",ownerId:"guest",requestId:"one"});
    assert.equal(reduce(state,{type:"PLANNER_TRIAL_USED",requestId:"old"}).trialUsed,false);
    state=reduce(state,{type:"PLANNER_TRIAL_USED",requestId:"one"});
    assert.equal(state.trialUsed,true);
});
