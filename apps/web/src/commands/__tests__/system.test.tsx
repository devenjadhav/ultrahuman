// @vitest-environment jsdom
import {useEffect,useMemo,type PropsWithChildren} from 'react'
import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react'
import {afterEach,describe,it,expect,vi} from 'vitest'
import {AccountContext,DataContext} from '../../data/hooks'
import {fakeServer} from '../../data/dev/fakeServer'
import {CommandSystemProvider,useCommandSystem,useRegionalCommand,useScope} from '../shortcuts'
import type {AppCommand} from '../catalog'
import {savePreferences} from '../preferences'
import {ShowHintTooltip,showHintTooltip} from '../../components/hints/ShowHintTooltip'
import {ShortcutsHelp,ShortcutPanel} from '../../components/shortcuts-help/Panels'
import {preferences} from '../../data/preferences'

afterEach(()=>{cleanup();history.replaceState({},'','/0/inbox');vi.restoreAllMocks()})
function setup(child?:React.ReactNode){
  const runtime=fakeServer(),box=runtime.mailbox('demo')
  function Shell({children}:PropsWithChildren){useEffect(()=>runtime.start(false),[])
    return <DataContext.Provider value={runtime}><AccountContext.Provider value="demo"><CommandSystemProvider>{children}</CommandSystemProvider></AccountContext.Provider></DataContext.Provider>}
  const view=render(<Shell>{child}</Shell>)
  return {...view,runtime,box,ready:()=>waitFor(()=>expect(box.list('inbox').ids.length).toBeGreaterThan(0))}
}
const key=(key:string,options:KeyboardEventInit={},target:EventTarget=window)=>fireEvent.keyDown(target as Element,{key,...options})
describe('mailbox keyboard entry points',()=>{
  it('moves, selects, stars and archives the target and undoes the modifier',async()=>{
    const {box,ready}=setup()
    await ready()
    key('j');expect(box.list('inbox').focus).toBe(1)
    const id=box.list('inbox').ids[1]!
    key('x');expect(box.list('inbox').selected.has(id)).toBe(true)
    const starred=box.state.threads[id]!.isStarred
    key('s');expect(box.state.threads[id]!.isStarred).toBe(!starred)
    key('e');expect(box.state.threads[id]!.isInInbox).toBe(false)
    key('z');await waitFor(()=>expect(box.state.threads[id]!.isInInbox).toBe(true))
  })
  it('opens snooze from Command, returns to Command on Esc, then dispatches a preset selected by Tab and Enter',async()=>{
    const {runtime,box,ready}=setup()
    await ready()
    const dispatch=vi.spyOn(runtime.modifiers,'dispatchModifier')
    const id=box.list('inbox').ids[0]!
    key('k',{ctrlKey:true})
    let input=screen.getByRole('combobox')
    fireEvent.change(input,{target:{value:'snooze'}});key('Enter',{},input)
    input=screen.getByRole('combobox',{name:'Remind me'})
    key('Escape',{},input)
    expect(screen.getByRole('dialog',{name:'Superhuman Command'})).toBeDefined()
    key('Escape',{},screen.getByRole('combobox'))
    key('h')
    input=screen.getByRole('combobox',{name:'Remind me'})
    key('Tab',{},input);const drop=screen.getByRole('button',{name:/if no reply ⌄/})
    key('ArrowDown',{},drop);key('Enter',{},drop)
    expect(screen.getByRole('button',{name:/regardless ⌄/})).toBeDefined()
    key('Enter',{},input)
    await waitFor(()=>expect(box.state.threads[id]?.meta.snoozedUntil).toBeGreaterThan(Date.now()))
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({type:'snooze',accountId:'demo',threadIds:[id]}))
  })
  it('creates then applies a label to the focused thread, preserving the original target',async()=>{
    const {box,ready}=setup();await ready()
    const id=box.list('inbox').ids[0]!
    key('l')
    const input=screen.getByRole('combobox')
    fireEvent.change(input,{target:{value:'Projects/November'}});key('Enter',{},input)
    fireEvent.click(screen.getByRole('button',{name:'Create'}))
    await waitFor(()=>expect(box.state.threads[id]?.labelIds).toContain('Projects/November'))
  })
  it('suppresses list shortcuts in an input and releases a regional registration on unmount',async()=>{
    const run=vi.fn()
    function Child(){useScope('compose')
      const c=useMemo<AppCommand>(()=>({id:'TEST_SEND',scopes:['compose'],title:'Test Send',section:'Compose',keys:['mod+enter'],run}),[])
      useRegionalCommand(c)
      return null
    }
    function Region(){return <output>{useCommandSystem().region}</output>}
    const {box,ready,unmount}=setup(<><Child/><Region/></>);await ready()
    expect(screen.getByText('compose')).toBeDefined()
    key('Enter',{ctrlKey:true});expect(run).toHaveBeenCalledOnce()
    unmount();key('Enter',{ctrlKey:true});expect(run).toHaveBeenCalledOnce()
    const next=setup(<input aria-label="Type"/>);await next.ready()
    const focus=next.box.list('inbox').focus
    key('j',{},screen.getByRole('textbox'));expect(next.box.list('inbox').focus).toBe(focus)
    key('j');expect(next.box.list('inbox').focus).toBe(focus+1)
    expect(box.list('inbox').focus).toBe(0)
  })
})
describe('right panes and teaching hints',()=>{
  it('renders the ordered groups, filters sections and highlights matches',()=>{
    render(<ShortcutsHelp flags={{developer:true,ai:true,team:true}} close={()=>{}}/>)
    expect([...document.querySelectorAll('.ShortcutsHelp-subtable-title')].map(x=>x.textContent)).toEqual(['Developer','Actions','Navigation','Conversations','Labels','Messages','Compose','Pop Out Compose','Format','Folders','Windows','Calendar','Filters'])
    fireEvent.change(screen.getByRole('textbox'),{target:{value:'hyperlink'}})
    expect(document.querySelectorAll('.ShortcutsHelp-subtable-title')).toHaveLength(1)
    expect(document.querySelector('.ShortcutsHelp-shortcut-row-highlighted')?.textContent).toContain('Hyperlink')
  })
  it('removes exact-selection operations in select-all mode',()=>{
    render(<ShortcutPanel selectAll/>)
    expect(screen.queryByText('Remind Me (Snooze)')).toBeNull();expect(screen.getByText('Mark Done (Archive)')).toBeDefined()
  })
  it('teaches mouse actions once and persists dismissal in preferences',()=>{
    savePreferences({dismissed:[],hintsEnabled:true})
    render(<ShowHintTooltip/>)
    act(()=>showHintTooltip('MOVE','keyboard'));expect(screen.queryByRole('status')).toBeNull()
    act(()=>showHintTooltip('MOVE','mouse'));fireEvent.click(within(screen.getByRole('status')).getByRole('button'))
    act(()=>showHintTooltip('MOVE'));expect(screen.queryByRole('status')).toBeNull()
    expect(JSON.stringify(preferences.getState())).toContain('"MOVE"')
  })
})
