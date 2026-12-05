import { EXTRA_CODING_PROBLEMS } from "./coding-problems-extra";

export type CodingLanguage = "cpp" | "java" | "c" | "javascript" | "python";

export type CodingProblem = {
  slug: string;
  title: string;
  difficulty: "Beginner" | "Easy" | "Medium" | "Hard";
  topics: string[];
  companies?: string[];
  prompt: string;
  inputFormat?: string;
  outputFormat?: string;
  constraints?: string;
  examples: string;
  explanation?: string;
  signatures: Record<"cpp" | "java" | "c", string> & {
    javascript?: string;
    python?: string;
  };
};

export const CODING_LANGUAGES: { id: CodingLanguage; label: string }[] = [
  { id: "cpp", label: "C++" },
  { id: "java", label: "Java" },
  { id: "c", label: "C" },
  { id: "javascript", label: "JavaScript" },
  { id: "python", label: "Python" },
];

export const COMPANY_TRENDS = [
  "All",
  "Google",
  "Amazon",
  "Microsoft",
  "Meta",
  "Uber",
  "Nexora Technologies",
  "TCS / Infosys",
] as const;

export type CompanyTrend = (typeof COMPANY_TRENDS)[number];

const BASE_CODING_PROBLEMS: CodingProblem[] = [
  { slug: "two-sum", title: "Two Sum", difficulty: "Easy", topics: ["Array", "Hash map"], companies: ["Google", "Amazon", "Microsoft", "Meta", "TCS / Infosys"], prompt: "Given an integer array nums and an integer target, return the indices of two distinct values whose sum is target. Exactly one answer exists.", examples: "Input: nums = [2,7,11,15], target = 9\nOutput: [0,1]\n\nInput: nums = [3,2,4], target = 6\nOutput: [1,2]", signatures: { cpp: "vector<int> twoSum(vector<int>& nums, int target)", java: "int[] twoSum(int[] nums, int target)", c: "int* twoSum(int* nums, int numsSize, int target, int* returnSize)" } },
  { slug: "valid-parentheses", title: "Valid Parentheses", difficulty: "Easy", topics: ["String", "Stack"], companies: ["Amazon", "Microsoft", "Meta", "Uber"], prompt: "Given a string containing only (), {}, and [], determine whether every opening bracket is closed by the same type in the correct order.", examples: "Input: s = \"()[]{}\"\nOutput: true\n\nInput: s = \"([)]\"\nOutput: false", signatures: { cpp: "bool isValid(string s)", java: "boolean isValid(String s)", c: "bool isValid(char* s)" } },
  { slug: "best-time-stock", title: "Best Time to Buy and Sell Stock", difficulty: "Easy", topics: ["Array", "Greedy"], companies: ["Amazon", "Google", "Microsoft", "Nexora Technologies"], prompt: "Choose one day to buy and a later day to sell. Return the maximum profit, or 0 if no profitable trade exists.", examples: "Input: prices = [7,1,5,3,6,4]\nOutput: 5\n\nInput: prices = [7,6,4,3,1]\nOutput: 0", signatures: { cpp: "int maxProfit(vector<int>& prices)", java: "int maxProfit(int[] prices)", c: "int maxProfit(int* prices, int pricesSize)" } },
  { slug: "contains-duplicate", title: "Contains Duplicate", difficulty: "Easy", topics: ["Array", "Hash set"], companies: ["Amazon", "Microsoft", "TCS / Infosys"], prompt: "Return true if any integer appears at least twice in nums; otherwise return false.", examples: "Input: nums = [1,2,3,1]\nOutput: true\n\nInput: nums = [1,2,3,4]\nOutput: false", signatures: { cpp: "bool containsDuplicate(vector<int>& nums)", java: "boolean containsDuplicate(int[] nums)", c: "bool containsDuplicate(int* nums, int numsSize)" } },
  { slug: "maximum-subarray", title: "Maximum Subarray", difficulty: "Medium", topics: ["Array", "Dynamic programming"], companies: ["Google", "Amazon", "Microsoft", "Uber"], prompt: "Find the contiguous, non-empty subarray with the largest sum and return that sum.", examples: "Input: nums = [-2,1,-3,4,-1,2,1,-5,4]\nOutput: 6\nExplanation: [4,-1,2,1] has sum 6.", signatures: { cpp: "int maxSubArray(vector<int>& nums)", java: "int maxSubArray(int[] nums)", c: "int maxSubArray(int* nums, int numsSize)" } },
  { slug: "move-zeroes", title: "Move Zeroes", difficulty: "Easy", topics: ["Array", "Two pointers"], companies: ["Meta", "Amazon", "Microsoft"], prompt: "Move every zero to the end of nums while keeping the order of non-zero values. Modify the array in-place.", examples: "Input: nums = [0,1,0,3,12]\nOutput: [1,3,12,0,0]", signatures: { cpp: "void moveZeroes(vector<int>& nums)", java: "void moveZeroes(int[] nums)", c: "void moveZeroes(int* nums, int numsSize)" } },
  { slug: "merge-sorted-array", title: "Merge Sorted Array", difficulty: "Easy", topics: ["Array", "Two pointers"], companies: ["Meta", "Microsoft", "TCS / Infosys"], prompt: "nums1 has m sorted values followed by n empty slots. Merge sorted nums2 into nums1 in-place so the result stays sorted.", examples: "Input: nums1 = [1,2,3,0,0,0], m = 3, nums2 = [2,5,6], n = 3\nOutput: [1,2,2,3,5,6]", signatures: { cpp: "void merge(vector<int>& nums1, int m, vector<int>& nums2, int n)", java: "void merge(int[] nums1, int m, int[] nums2, int n)", c: "void merge(int* nums1, int m, int* nums2, int n)" } },
  { slug: "binary-search", title: "Binary Search", difficulty: "Easy", topics: ["Array", "Binary search"], companies: ["Google", "Amazon", "Microsoft", "Uber", "Nexora Technologies"], prompt: "Given a sorted array of distinct integers, return the index of target or -1 if it is absent. Aim for O(log n) time.", examples: "Input: nums = [-1,0,3,5,9,12], target = 9\nOutput: 4\n\nInput: nums = [-1,0,3,5,9,12], target = 2\nOutput: -1", signatures: { cpp: "int search(vector<int>& nums, int target)", java: "int search(int[] nums, int target)", c: "int search(int* nums, int numsSize, int target)" } },
  { slug: "climbing-stairs", title: "Climbing Stairs", difficulty: "Easy", topics: ["Dynamic programming"], companies: ["Amazon", "Google", "TCS / Infosys"], prompt: "You can climb 1 or 2 steps at a time. Return the number of distinct ways to reach step n.", examples: "Input: n = 2\nOutput: 2\n\nInput: n = 3\nOutput: 3", signatures: { cpp: "int climbStairs(int n)", java: "int climbStairs(int n)", c: "int climbStairs(int n)" } },
  { slug: "majority-element", title: "Majority Element", difficulty: "Easy", topics: ["Array", "Voting"], companies: ["Google", "Amazon", "Meta"], prompt: "Return the value that appears more than floor(n / 2) times. The majority element is guaranteed to exist.", examples: "Input: nums = [3,2,3]\nOutput: 3\n\nInput: nums = [2,2,1,1,1,2,2]\nOutput: 2", signatures: { cpp: "int majorityElement(vector<int>& nums)", java: "int majorityElement(int[] nums)", c: "int majorityElement(int* nums, int numsSize)" } },
  { slug: "longest-substring", title: "Longest Substring Without Repeating Characters", difficulty: "Medium", topics: ["String", "Sliding window"], companies: ["Amazon", "Microsoft", "Google", "Uber"], prompt: "Return the length of the longest substring of s that contains no repeated characters.", examples: "Input: s = \"abcabcbb\"\nOutput: 3\n\nInput: s = \"bbbbb\"\nOutput: 1", signatures: { cpp: "int lengthOfLongestSubstring(string s)", java: "int lengthOfLongestSubstring(String s)", c: "int lengthOfLongestSubstring(char* s)" } },
  { slug: "product-except-self", title: "Product of Array Except Self", difficulty: "Medium", topics: ["Array", "Prefix and suffix"], companies: ["Amazon", "Meta", "Google"], prompt: "Return an array where answer[i] is the product of all nums except nums[i]. Do not use division; target O(n) time.", examples: "Input: nums = [1,2,3,4]\nOutput: [24,12,8,6]\n\nInput: nums = [-1,1,0,-3,3]\nOutput: [0,0,9,0,0]", signatures: { cpp: "vector<int> productExceptSelf(vector<int>& nums)", java: "int[] productExceptSelf(int[] nums)", c: "int* productExceptSelf(int* nums, int numsSize, int* returnSize)" } },
  { slug: "three-sum", title: "3Sum", difficulty: "Medium", topics: ["Array", "Two pointers"], companies: ["Meta", "Amazon", "Google", "Microsoft"], prompt: "Return all unique triplets [a,b,c] such that a + b + c == 0. The result must not contain duplicate triplets.", examples: "Input: nums = [-1,0,1,2,-1,-4]\nOutput: [[-1,-1,2],[-1,0,1]]\n\nInput: nums = [0,1,1]\nOutput: []", signatures: { cpp: "vector<vector<int>> threeSum(vector<int>& nums)", java: "List<List<Integer>> threeSum(int[] nums)", c: "int** threeSum(int* nums, int numsSize, int* returnSize, int** returnColumnSizes)" } },
  { slug: "container-water", title: "Container With Most Water", difficulty: "Medium", topics: ["Array", "Two pointers"], companies: ["Google", "Amazon", "Meta"], prompt: "Choose two vertical lines that hold the most water. Return the maximum area formed with the x-axis.", examples: "Input: height = [1,8,6,2,5,4,8,3,7]\nOutput: 49\n\nInput: height = [1,1]\nOutput: 1", signatures: { cpp: "int maxArea(vector<int>& height)", java: "int maxArea(int[] height)", c: "int maxArea(int* height, int heightSize)" } },
  { slug: "coin-change", title: "Coin Change", difficulty: "Medium", topics: ["Dynamic programming"], companies: ["Amazon", "Microsoft", "Google", "Nexora Technologies"], prompt: "Return the fewest coins needed to make amount. Return -1 if the amount cannot be formed.", examples: "Input: coins = [1,2,5], amount = 11\nOutput: 3\nExplanation: 11 = 5 + 5 + 1.\n\nInput: coins = [2], amount = 3\nOutput: -1", signatures: { cpp: "int coinChange(vector<int>& coins, int amount)", java: "int coinChange(int[] coins, int amount)", c: "int coinChange(int* coins, int coinsSize, int amount)" } },
  { slug: "flood-fill", title: "Flood Fill", difficulty: "Easy", topics: ["Matrix", "DFS"], companies: ["Google", "Amazon", "Microsoft"], prompt: "Starting at (sr, sc), recolor the connected region of the same original color. Return the updated image.", examples: "Input: image = [[1,1,1],[1,1,0],[1,0,1]], sr = 1, sc = 1, color = 2\nOutput: [[2,2,2],[2,2,0],[2,0,1]]", signatures: { cpp: "vector<vector<int>> floodFill(vector<vector<int>>& image, int sr, int sc, int color)", java: "int[][] floodFill(int[][] image, int sr, int sc, int color)", c: "int** floodFill(int** image, int imageSize, int* imageColSize, int sr, int sc, int color, int* returnSize, int** returnColumnSizes)" } },
  { slug: "longest-common-prefix", title: "Longest Common Prefix", difficulty: "Easy", topics: ["String"], companies: ["Amazon", "Google", "TCS / Infosys"], prompt: "Return the longest prefix shared by every string in strs. Return an empty string if there is no shared prefix.", examples: "Input: strs = [\"flower\",\"flow\",\"flight\"]\nOutput: \"fl\"\n\nInput: strs = [\"dog\",\"racecar\",\"car\"]\nOutput: \"\"", signatures: { cpp: "string longestCommonPrefix(vector<string>& strs)", java: "String longestCommonPrefix(String[] strs)", c: "char* longestCommonPrefix(char** strs, int strsSize)" } },
  { slug: "valid-anagram", title: "Valid Anagram", difficulty: "Easy", topics: ["String", "Hash map"], companies: ["Uber", "Amazon", "Google"], prompt: "Return true if t is an anagram of s, using every character of s exactly once.", examples: "Input: s = \"anagram\", t = \"nagaram\"\nOutput: true\n\nInput: s = \"rat\", t = \"car\"\nOutput: false", signatures: { cpp: "bool isAnagram(string s, string t)", java: "boolean isAnagram(String s, String t)", c: "bool isAnagram(char* s, char* t)" } },
  { slug: "longest-consecutive", title: "Longest Consecutive Sequence", difficulty: "Hard", topics: ["Array", "Hash set"], companies: ["Google", "Amazon", "Meta"], prompt: "Return the length of the longest run of consecutive integer values in nums. The values do not need to be adjacent in the input. Target O(n) time.", examples: "Input: nums = [100,4,200,1,3,2]\nOutput: 4\nExplanation: [1,2,3,4] is the longest consecutive run.\n\nInput: nums = [0,3,7,2,5,8,4,6,0,1]\nOutput: 9", signatures: { cpp: "int longestConsecutive(vector<int>& nums)", java: "int longestConsecutive(int[] nums)", c: "int longestConsecutive(int* nums, int numsSize)" } },
  { slug: "min-stack", title: "Min Stack", difficulty: "Medium", topics: ["Stack", "Design"], companies: ["Amazon", "Microsoft", "Uber"], prompt: "Design a stack supporting push, pop, top, and retrieving the minimum element, all in O(1) time.", examples: "Operations: push(-2), push(0), push(-3), getMin(), pop(), top(), getMin()\nResults: null, null, null, -3, null, 0, -2", signatures: { cpp: "// Implement MinStack: push, pop, top, and getMin", java: "// Implement class MinStack with push, pop, top, and getMin", c: "// Implement MinStack operations using a struct and functions" } },
];

export const CODING_PROBLEMS: CodingProblem[] = [
  ...BASE_CODING_PROBLEMS,
  ...EXTRA_CODING_PROBLEMS,
];

export function getProblem(slug: string) {
  return CODING_PROBLEMS.find((problem) => problem.slug === slug) ?? CODING_PROBLEMS[0];
}

export function getProblemStarter(slug: string, language: CodingLanguage) {
  const problem = getProblem(slug);
  if (language === "cpp") return `#include <bits/stdc++.h>\nusing namespace std;\n\nclass Solution {\npublic:\n    ${problem.signatures.cpp} {\n        // TODO: implement your solution\n    }\n};`;
  if (language === "java") return `import java.util.*;\n\nclass Solution {\n    public ${problem.signatures.java} {\n        // TODO: implement your solution\n    }\n}`;
  if (language === "javascript") {
    const sig = problem.signatures.javascript ?? `function solution()`;
    return `// ${problem.title}\n${sig} {\n    // TODO: implement your solution\n}`;
  }
  if (language === "python") {
    const sig = problem.signatures.python ?? `def solution(self):`;
    return `class Solution:\n    ${sig}\n        # TODO: implement your solution\n        pass`;
  }
  return `#include <stdbool.h>\n#include <stdlib.h>\n#include <string.h>\n\n${problem.signatures.c} {\n    // TODO: implement your solution\n}`;
}

export type ProblemInterviewerGuidance = {
  hints: string[];
  optimalComplexity: { time: string; space: string; explanation: string };
  edgeCases: string[];
  followUpQuestions: string[];
};

export function getProblemAIInterviewerGuidance(slug: string): ProblemInterviewerGuidance {
  const guidanceMap: Record<string, ProblemInterviewerGuidance> = {
    "two-sum": {
      hints: [
        "A brute-force check tests all pairs in O(N²). Can we trade a small amount of memory for speed?",
        "Store the complement (target - num) in a hash table as you scan each number.",
        "Single-pass: In one loop, check if current element's complement exists in the map; if so, return both indices; otherwise insert the current element."
      ],
      optimalComplexity: { time: "O(N)", space: "O(N)", explanation: "Hash table lookups take O(1) amortized time, allowing single linear scan." },
      edgeCases: ["Negative values", "Target requires same number twice (e.g. [3,3] target 6)", "Zeroes as target or elements"],
      followUpQuestions: [
        "What if the input array is already sorted? Can you achieve O(1) extra space?",
        "How would you handle duplicate pairs if the question asked for all unique pairs?"
      ]
    },
    "valid-parentheses": {
      hints: [
        "When an opening bracket appears, which corresponding closing bracket must appear first?",
        "Use a LIFO (Last In, First Out) stack to store opening characters.",
        "When a closing bracket is encountered, verify the top of the stack matches; if empty or mismatch, return false."
      ],
      optimalComplexity: { time: "O(N)", space: "O(N)", explanation: "Each bracket is pushed and popped from the stack at most once." },
      edgeCases: ["Odd string length (immediately false)", "String starting with closing bracket", "Unmatched open brackets remaining at end"],
      followUpQuestions: [
        "How would you extend this if parentheses could also contain wildcards ('*') matching any character?",
        "Can you minimize memory allocations by reusing the existing string buffer as an in-place stack?"
      ]
    },
    "maximum-subarray": {
      hints: [
        "Kadane's algorithm: at each index, decide whether to add current element to existing sum or start a new subarray.",
        "Maintain current_sum and max_so_far. If current_sum drops below 0, reset it to 0.",
        "State transition: current_sum = max(nums[i], current_sum + nums[i]); max_so_far = max(max_so_far, current_sum)."
      ],
      optimalComplexity: { time: "O(N)", space: "O(1)", explanation: "Only two state variables are needed during a single traversal." },
      edgeCases: ["All negative numbers (result must be the least negative single element)", "Single-element array", "Large arrays with sum overflow"],
      followUpQuestions: [
        "How would you solve this using a Divide and Conquer approach in O(N log N)?",
        "If the problem also asks for the start and end indices of the maximal subarray, how do you track them?"
      ]
    },
    "binary-search": {
      hints: [
        "Take advantage of the sorted property by comparing the target with the midpoint.",
        "Calculate midpoint as mid = low + (high - low) / 2 to avoid integer overflow.",
        "Adjust low = mid + 1 if target > nums[mid], or high = mid - 1 if target < nums[mid]."
      ],
      optimalComplexity: { time: "O(log N)", space: "O(1)", explanation: "The search space halves with each iteration." },
      edgeCases: ["Target smaller than nums[0] or greater than nums[n-1]", "Single element matching/not matching", "Array of size 2"],
      followUpQuestions: [
        "How would you find the first or last occurrence of a target if duplicates are present?",
        "How would you search in a rotated sorted array?"
      ]
    }
  };

  if (guidanceMap[slug]) return guidanceMap[slug];

  const problem = getProblem(slug);
  return {
    hints: [
      `Carefully observe constraints on ${problem.title}. Consider how ${problem.topics.join(" and ")} can simplify state tracking.`,
      "Evaluate whether a two-pointer, hashing, or monotonic structure eliminates repetitive work.",
      "Work backwards from the base case and confirm loop invariants before implementing boundary conditions."
    ],
    optimalComplexity: { time: "O(N)", space: "O(1) to O(N)", explanation: "Standard optimal algorithmic pattern for " + problem.topics.join(", ") },
    edgeCases: ["Empty or 1-element input", "Extremal constraints (max/min integers)", "Duplicate and negative inputs"],
    followUpQuestions: [
      "What are the trade-offs between a recursive approach and an iterative state machine?",
      "How would you test this algorithm under heavy production concurrency or distributed chunks?"
    ]
  };
}
