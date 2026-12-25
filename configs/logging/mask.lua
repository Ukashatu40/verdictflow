-- Second masking layer of the log standard (configs/observability/logging.yaml, masks), for every line of the node:
-- also Envoy, Kafka, Neo4j and PostgreSQL, which do not use our formatter. Called by the lua filter of fluent-bit.yaml.
--
-- Lua patterns have no alternation and no look-behind, so each mask is written by hand in the order of logging.yaml.
-- It passes the same mask_tests as the Java formatter and the Python reference (tools/observability/logging_test.py
-- runs them in the pinned Fluent Bit image). Hand-written, not generated: change it together with logging.yaml.

local function is_digit(c) return c ~= "" and c:match("%d") ~= nil end

local function luhn(d)
  local sum = 0
  for i = 0, #d - 1 do
    local n = tonumber(d:sub(#d - i, #d - i))
    if i % 2 == 1 then n = n * 2; if n > 9 then n = n - 9 end end
    sum = sum + n
  end
  return sum % 10 == 0
end

-- card-number: (?<![0-9])[0-9](?:[ -]?[0-9]){12,18}(?![0-9]), then the Luhn check.
local function cards(s)
  local out, i, n, from = {}, 1, #s, 1
  while i <= n do
    if is_digit(s:sub(i, i)) and not is_digit(s:sub(i - 1, i - 1)) then
      local j, count, ends = i, 0, {}
      while j <= n and count < 19 do
        local c = s:sub(j, j)
        if is_digit(c) then count = count + 1; ends[count] = j; j = j + 1
        elseif (c == " " or c == "-") and count > 0 and is_digit(s:sub(j + 1, j + 1)) then j = j + 1
        else break end
      end
      local stop
      for k = count, 13, -1 do -- longest first, like the greedy regex
        if not is_digit(s:sub(ends[k] + 1, ends[k] + 1)) then stop = ends[k]; break end
      end
      if stop then
        local found = s:sub(i, stop)
        if luhn((found:gsub("[^0-9]", ""))) then
          out[#out + 1] = s:sub(from, i - 1); out[#out + 1] = "[card]"; from = stop + 1
        end
        i = stop + 1
      else
        i = (count > 0 and ends[count] or i) + 1
      end
    else
      i = i + 1
    end
  end
  out[#out + 1] = s:sub(from)
  return table.concat(out)
end

local function caseless(word)
  return (word:gsub("%a", function(c) return "[" .. c:upper() .. c:lower() .. "]" end))
end

-- national-id and account: the word, at most 4 separators, perhaps "no" or "number", at most 4 separators, then the digits.
local function labelled(s, name, length, replacement)
  local out, from, init = {}, 1, 1
  while true do
    local a, b, word = s:find("%f[%w_](" .. caseless(name) .. ")%f[^%w_]", init)
    if not a then break end
    local rest = s:sub(b + 1)
    local gap = #rest:match("^[ %.:=#%-]*")
    local middle = rest:sub(gap + 1):match("^" .. caseless("number")) or rest:sub(gap + 1):match("^" .. caseless("no")) or ""
    local second = #rest:sub(gap + #middle + 1):match("^[ %.:=#%-]*")
    local digits = rest:sub(gap + #middle + second + 1):match("^%d+") or ""
    local fits = middle == "" and gap <= 8 or gap <= 4 and second <= 4
    if fits and #digits == length then
      local stop = b + gap + #middle + second + length
      out[#out + 1] = s:sub(from, a - 1); out[#out + 1] = word .. " " .. replacement; from = stop + 1; init = stop + 1
    else
      init = b + 1
    end
  end
  out[#out + 1] = s:sub(from)
  return table.concat(out)
end

-- phone: +234, 234 or 0, then 7, 8 or 9, then 0 or 1, then 8 digits; a space or a dash may stand between the groups.
local function phones(s)
  local rest = "[789][01]%d[ %-]?%d%d%d[ %-]?%d%d%d%d%f[%D]"
  s = s:gsub("%+234[ %-]?" .. rest, "[phone]")
  s = s:gsub("%f[%d]234[ %-]?" .. rest, "[phone]")
  return (s:gsub("%f[%d]0" .. rest, "[phone]"))
end

local SECRETS = {caseless("password"), caseless("passwd"), caseless("secret"), caseless("api") .. "[_%-]?" .. caseless("key"), caseless("private") .. "[_%-]?" .. caseless("key")}

-- ipv4: the last octet becomes 0; not inside a longer dotted number such as a version.
local function ipv4(s)
  local out, init, from = {}, 1, 1
  while true do
    local a, b, o1, o2, o3, o4 = s:find("(%d+)%.(%d+)%.(%d+)%.(%d+)", init)
    if not a then break end
    local function octet(x) return #x <= 3 and tonumber(x) <= 255 and not (#x == 3 and x:sub(1, 1) == "0") end
    local before, after = s:sub(a - 1, a - 1), s:sub(b + 1, b + 1)
    if octet(o1) and octet(o2) and octet(o3) and octet(o4) and not before:match("[%d.]") and not after:match("[%d.]") then
      out[#out + 1] = s:sub(from, a - 1); out[#out + 1] = o1 .. "." .. o2 .. "." .. o3 .. ".0"; from = b + 1; init = b + 1
    else
      init = a + 1
    end
  end
  out[#out + 1] = s:sub(from)
  return table.concat(out)
end

function mask_text(s)
  s = cards(s)
  for _, name in ipairs({"bvn", "nin"}) do s = labelled(s, name, 11, "[national-id]") end
  for _, name in ipairs({"account", "acct", "nuban"}) do s = labelled(s, name, 10, "[account]") end
  s = s:gsub("[%w%._%%%+%-]+@[%w%.%-]+%.%a%a+", "[email]")
  s = phones(s)
  s = s:gsub("(eyJ([%w_%-]+)%.([%w_%-]+)%.[%w_%-]*)", function(all, a, b) if #a >= 5 and #b >= 5 then return "[token]" end return all end)
  s = s:gsub("([Bb][Ee][Aa][Rr][Ee][Rr]%s+([%w%._~%+/%-]+)=*)", function(all, t) if #t >= 10 then return "[token]" end return all end)
  for _, name in ipairs(SECRETS) do
    s = s:gsub("%f[%w_](" .. name .. ")%s*[=:]%s*[^%s,;]+", "%1=[secret]")
  end
  return ipv4(s)
end

local function mask_value(v)
  if type(v) == "string" then return mask_text(v) end
  if type(v) == "table" then
    for k, x in pairs(v) do v[k] = mask_value(x) end
  end
  return v
end

-- 2026-12-21T10:42:07.311Z -> seconds since 1970, without the time zone of the node.
local function epoch(iso)
  local y, m, d, H, M, S, frac = iso:match("^(%d%d%d%d)-(%d%d)-(%d%d)T(%d%d):(%d%d):(%d%d)(%.?%d*)Z$")
  if not y then return nil end
  y, m, d = tonumber(y), tonumber(m), tonumber(d)
  if m <= 2 then y = y - 1 end
  local era = math.floor(y / 400)
  local yoe = y - era * 400
  local doy = math.floor((153 * (m + (m > 2 and -3 or 9)) + 2) / 5) + d - 1
  local doe = yoe * 365 + math.floor(yoe / 4) - math.floor(yoe / 100) + doy
  local days = era * 146097 + doe - 719468
  return days * 86400 + tonumber(H) * 3600 + tonumber(M) * 60 + tonumber(S) + (tonumber("0" .. frac) or 0)
end

-- The time of the line becomes the time of the record; Elasticsearch gets it back as @timestamp from the output.
function mask_record(tag, timestamp, record)
  mask_value(record)
  local at = type(record["@timestamp"]) == "string" and epoch(record["@timestamp"])
  if at then
    record["@timestamp"] = nil
    return 1, at, record
  end
  return 2, timestamp, record
end
