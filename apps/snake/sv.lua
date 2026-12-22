-- Records of an arcade game: the ten best and everybody's own best. The game runs on the client, so a score is the
-- client's word; only values no game can give are refused. Shared by the four games, tablet.app.id tells which one this is.
local GAMES = { tetris = { max = 5000000 }, snake = { max = 640 }, g2048 = { max = 4000000 }, mines = { max = 9999, min = 5, low = true } }
local RULES = GAMES[ tablet.app.id ]
local board = ( tablet.storage.read( "scores" ) or {} ).list or {} -- { sid, name, score, time } ..., the best first
local seen, busy = {}, {}

local function Sort()
    table.sort( board, function( a, b )
        if a.score ~= b.score then if RULES.low then return a.score < b.score end return a.score > b.score end
        return ( a.time or 0 ) < ( b.time or 0 )
    end )
end

local function State( ply )
    local sid, top, mine, place = ply:SteamID64(), {}, nil, nil
    for i, r in ipairs( board ) do
        if i <= 10 then top[ i ] = { name = r.name, score = r.score, me = r.sid == sid } end
        if r.sid == sid then mine, place = r.score, i end
    end
    return { top = top, mine = mine, place = place }
end

tablet.net.receive( "get", function( ply )
    seen[ ply:SteamID64() ] = ply
    tablet.net.send( ply, "scores", State( ply ) )
end )

tablet.net.receive( "score", function( ply, data )
    local score, sid = tonumber( data.score ), ply:SteamID64()
    if score == nil or score ~= score or ( busy[ sid ] or 0 ) > os.time() then return end
    busy[ sid ] = os.time() + 1
    score = math.floor( score )
    if score < ( RULES.min or 1 ) or score > RULES.max then return end
    tablet.stats.add( ply, "games", 1 )
    if tablet.app.id == "mines" then tablet.stats.add( ply, "mines", 1 ) else tablet.stats.max( ply, tablet.app.id, score ) end
    local leader, mine = board[ 1 ], nil
    for _, r in ipairs( board ) do if r.sid == sid then mine = r end end
    local better = mine == nil or ( RULES.low and score < mine.score ) or ( not RULES.low and score > mine.score )
    if better then
        if mine == nil then mine = { sid = sid } board[ #board + 1 ] = mine end
        mine.name, mine.score, mine.time = ply:Nick(), score, os.time()
        Sort()
        tablet.storage.write( "scores", { list = board } )
        if board[ 1 ].sid == sid then tablet.stats.max( ply, "leader", 1 ) end
        -- the first place changed hands: tell the one who had it
        if leader ~= nil and leader.sid ~= sid and board[ 1 ].sid == sid then
            local old = seen[ leader.sid ]
            if old ~= nil and IsValid( old ) then tablet.notify( old, tablet.t( "beaten" ), tablet.t( "beaten_by", ply:Nick(), score ), {} ) end
        end
    end
    for id, other in pairs( seen ) do if IsValid( other ) then tablet.net.send( other, "scores", State( other ) ) else seen[ id ] = nil end end
end )
