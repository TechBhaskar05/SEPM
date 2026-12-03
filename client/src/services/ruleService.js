import { api, toApiError } from './httpClient.js';

async function request(config) {
  try {
    const { data } = await api.request(config);
    return data;
  } catch (error) {
    throw toApiError(error);
  }
}

export function listRules() {
  return request({ method: 'get', url: '/rule-engine/rules' }).then(
    (data) => data.rules,
  );
}

export function createRule(payload) {
  return request({
    method: 'post',
    url: '/rule-engine/rules',
    data: payload,
  }).then((data) => data.rule);
}

export function updateRule(id, payload) {
  return request({
    method: 'patch',
    url: `/rule-engine/rules/${id}`,
    data: payload,
  }).then((data) => data.rule);
}

export function deleteRule(id) {
  return request({ method: 'delete', url: `/rule-engine/rules/${id}` });
}

export function reorderRules(ruleIds) {
  return request({
    method: 'patch',
    url: '/rule-engine/rules/reorder',
    data: { ruleIds },
  }).then((data) => data.rules);
}
