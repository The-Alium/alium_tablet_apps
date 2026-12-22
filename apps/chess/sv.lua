-- Games of two players: invitations, whose turn it is, the list of moves, spectators. The rules are checked by the
-- clients of both players: a move the other side finds impossible ends the game without a winner.
local saved = tablet.storage.read( "games" ) or {}
local games, invites, seen, watch = saved.games or {}, {}, {}, {}
local last_id, last_invite = saved.last or 0, 0
local DAY = 86400

local function Save() tablet.storage.write( "games", { games = games, last = last_id } ) end
local function Find( sid ) for _, p in ipairs( tablet.players() ) do if p.sid == sid then return p end end end
local function Side( g, sid ) if g.white == sid then return 1 end if g.black == sid then return -1 end return 0 end

local function Lobby( ply )
    local sid, out = ply:SteamID64(), { me = ply:SteamID64(), games = {}, invites = {}, players = {} }
    for _, g in ipairs( games ) do
        out.games[ #out.games + 1 ] = { id = g.id, kind = g.kind, white_name = g.white_name, black_name = g.black_name, side = Side( g, sid ), n = #g.moves, over = g.over }
    end
    for id, i in pairs( invites ) do
        if i.to == sid or i.from == sid then out.invites[ #out.invites + 1 ] = { id = id, kind = i.kind, mine = i.from == sid, name = i.from == sid and i.to_name or i.from_name } end
    end
    for _, p in ipairs( tablet.players() ) do if p.sid ~= sid and not p.bot then out.players[ #out.players + 1 ] = { sid = p.sid, name = p.name } end end
    return out
end

local function Everybody()
    for sid, ply in pairs( seen ) do if IsValid( ply ) then tablet.net.send( ply, "lobby", Lobby( ply ) ) else seen[ sid ], watch[ sid ] = nil, nil end end
end

local function Get( id ) for i, g in ipairs( games ) do if g.id == id then return g, i end end end

local function Show( g )
    for sid, ply in pairs( seen ) do
        if IsValid( ply ) and watch[ sid ] == g.id then tablet.net.send( ply, "game", { game = g, side = Side( g, sid ) } ) end
    end
end

local function Tell( sid, title, text, go )
    local p = Find( sid )
    if p ~= nil and not p.bot then tablet.notify( p.ply, title, text, go ) end
end

-- finished games stay a day, 40 games at most
local function Tidy()
    for i = #games, 1, -1 do
        local g = games[ i ]
        if ( g.over and os.time() - g.time > DAY ) or os.time() - g.time > DAY * 14 then table.remove( games, i ) end
    end
    while #games > 40 do table.remove( games, 1 ) end
end

local function End( g, win, why )
    g.over, g.draw, g.time = { win = win, why = why }, nil, os.time()
    if why ~= "dispute" and #g.moves >= 8 then
        for sid, side in pairs( { [ g.white ] = 1, [ g.black ] = -1 } ) do
            local p = Find( sid )
            if p ~= nil then
                tablet.stats.add( p.ply, "games", 1 )
                if win == side then tablet.stats.add( p.ply, "wins", 1 ) tablet.stats.add( p.ply, g.kind, 1 ) end
            end
        end
    end
    Save() Show( g ) Everybody()
end

local function On( name, fn )
    tablet.net.receive( name, function( ply, data ) seen[ ply:SteamID64() ] = ply fn( ply, ply:SteamID64(), data ) end )
end

On( "lobby", function( ply ) Tidy() tablet.net.send( ply, "lobby", Lobby( ply ) ) end )

On( "open", function( ply, sid, d )
    local g = Get( d.id )
    watch[ sid ] = g and g.id or nil
    if g ~= nil then tablet.net.send( ply, "game", { game = g, side = Side( g, sid ) } ) end
end )

On( "invite", function( ply, sid, d )
    local to = Find( d.to )
    if to == nil or to.bot or to.sid == sid or ( d.kind ~= "chess" and d.kind ~= "checkers" ) then return end
    local mine = 0
    for id, i in pairs( invites ) do
        if i.time < os.time() - 600 then invites[ id ] = nil elseif i.from == sid then mine = mine + 1 if i.to == to.sid and i.kind == d.kind then return end end
    end
    if mine >= 5 then return end
    last_invite = last_invite + 1
    invites[ last_invite ] = { from = sid, from_name = ply:Nick(), to = to.sid, to_name = to.name, kind = d.kind, color = d.color, time = os.time() }
    Tell( to.sid, tablet.t( "n_invite" ), tablet.t( "n_invite_" .. d.kind, ply:Nick() ), { lobby = true } )
    Everybody()
end )

On( "answer", function( ply, sid, d )
    local i = invites[ d.id ]
    if i == nil or ( i.to ~= sid and i.from ~= sid ) then return end
    invites[ d.id ] = nil
    if i.to == sid and d.yes then
        local first = i.color == "white" or ( i.color ~= "black" and math.random( 2 ) == 1 )
        last_id = last_id + 1
        local g = { id = last_id, kind = i.kind, moves = {}, time = os.time(),
            white = first and i.from or i.to, white_name = first and i.from_name or i.to_name, black = first and i.to or i.from, black_name = first and i.to_name or i.from_name }
        games[ #games + 1 ] = g
        Tidy() Save()
        watch[ sid ] = g.id
        Show( g )
        Tell( i.from, tablet.t( "n_started" ), tablet.t( "n_accepted", ply:Nick() ), { game = g.id } )
    elseif i.to == sid then
        Tell( i.from, tablet.t( "n_declined" ), tablet.t( "n_declined_by", ply:Nick() ), { lobby = true } )
    end
    Everybody()
end )

On( "move", function( ply, sid, d )
    local g = Get( d.id )
    if g == nil or g.over then return end
    local side, turn = Side( g, sid ), #g.moves % 2 == 0 and 1 or -1
    local move = tostring( d.move or "" )
    if side ~= turn or d.n ~= #g.moves or #move > 60 or not string.match( move, "^[%d%-NBRQ]+$" ) or #g.moves > 600 then return end
    g.moves[ #g.moves + 1 ], g.time, g.draw = move, os.time(), nil
    local over = d.over
    if istable( over ) and ( over.win == 0 or over.win == side ) then
        -- the other side checks it and may dispute; a client can only give the point to itself by a move seen by both
        End( g, over.win, string.sub( tostring( over.why or "" ), 1, 12 ) )
    else
        Save() Show( g ) Everybody()
    end
    local other = side == 1 and g.black or g.white
    if watch[ other ] ~= g.id or d.over then
        Tell( other, tablet.t( g.over and "n_over" or "n_turn" ), tablet.t( "n_moved", ply:Nick() ), { game = g.id } )
    end
end )

On( "act", function( ply, sid, d )
    local g = Get( d.id )
    if g == nil then return end
    local side = Side( g, sid )
    if side == 0 or ( g.over and d.what ~= "dispute" ) then return end
    if d.what == "resign" then End( g, -side, "resign" )
    elseif d.what == "draw" then
        if g.draw == -side then End( g, 0, "agreed" ) else
            g.draw = side
            Show( g )
            local other = side == 1 and g.black or g.white
            if watch[ other ] ~= g.id then Tell( other, tablet.t( "n_draw" ), tablet.t( "n_draw_by", ply:Nick() ), { game = g.id } ) end
        end
    elseif d.what == "nodraw" and g.draw == -side then g.draw = nil Show( g )
    elseif d.what == "dispute" and ( #g.moves % 2 == 0 and 1 or -1 ) == side and ( not g.over or g.over.why ~= "resign" and g.over.why ~= "agreed" ) then
        -- only about the last move of the other side
        g.over = { win = 0, why = "dispute" }
        Save() Show( g ) Everybody()
    end
end )
