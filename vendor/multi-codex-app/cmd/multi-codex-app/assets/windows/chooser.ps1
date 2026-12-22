param([Parameter(Mandatory=$true)][string]$ConfigPath, [switch]$ValidateOnly)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationFramework
$config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
[xml]$layout = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" Title="Multi Codex" Width="480" Height="500" MinHeight="350" WindowStartupLocation="CenterScreen" Background="#F5F6F9">
 <Grid Margin="28"><Grid.RowDefinitions><RowDefinition Height="Auto"/><RowDefinition Height="Auto"/><RowDefinition Height="*"/><RowDefinition Height="Auto"/></Grid.RowDefinitions>
  <TextBlock Text="Choose a Codex profile" FontSize="24" FontWeight="SemiBold" Foreground="#191D2A"/>
  <TextBlock Grid.Row="1" Text="Use the profile where you clicked Connect." Margin="0,10,0,22" Foreground="#626A7D"/>
  <ListBox Name="Profiles" Grid.Row="2" BorderThickness="0" Background="White" Padding="8" FontSize="16" DisplayMemberPath="name"/>
  <StackPanel Grid.Row="3" Orientation="Horizontal" HorizontalAlignment="Right" Margin="0,22,0,0"><Button Name="Cancel" Content="Cancel" Width="85" Padding="8" Margin="0,0,10,0" IsCancel="True"/><Button Name="Continue" Content="Continue" Width="100" Padding="8" IsEnabled="False" IsDefault="True"/></StackPanel>
 </Grid>
</Window>
'@
$window = [Windows.Markup.XamlReader]::Load((New-Object System.Xml.XmlNodeReader $layout))
$list = $window.FindName('Profiles')
$palette = @{ white='#FAFAFA'; yellow='#FACC15'; blue='#1D4ED8'; purple='#6D28D9'; teal='#0F766E' }
$defaults = @('white', 'yellow', 'blue', 'purple', 'teal')
$brushConverter = New-Object System.Windows.Media.BrushConverter
foreach ($profile in $config.profiles) {
    $colorName = ([string]$profile.iconColor).ToLowerInvariant()
    if ($colorName -match '^#[0-9a-f]{6}$') { $color = $colorName }
    elseif ($palette.ContainsKey($colorName)) { $color = $palette[$colorName] }
    else {
        $index = ([Math]::Max(1, [int]$profile.id) - 1) % $defaults.Count
        $color = $palette[$defaults[$index]]
    }
    $item = New-Object System.Windows.Controls.ListBoxItem
    $row = New-Object System.Windows.Controls.StackPanel
    $row.Orientation = [System.Windows.Controls.Orientation]::Horizontal
    $swatch = New-Object System.Windows.Controls.Border
    $swatch.Width = 20
    $swatch.Height = 20
    $swatch.CornerRadius = [System.Windows.CornerRadius]::new(4)
    $swatch.BorderThickness = [System.Windows.Thickness]::new(1)
    $swatch.BorderBrush = $brushConverter.ConvertFromString('#D1D5DB')
    $swatch.Background = $brushConverter.ConvertFromString($color)
    $label = New-Object System.Windows.Controls.TextBlock
    $label.Margin = [System.Windows.Thickness]::new(10, 0, 0, 0)
    $label.VerticalAlignment = [System.Windows.VerticalAlignment]::Center
    $label.Text = '#{0}   {1}   {2}' -f $profile.id, $profile.name, $color.ToUpperInvariant()
    [void]$row.Children.Add($swatch)
    [void]$row.Children.Add($label)
    $item.Content = $row
    $item.Tag = $profile
    [void]$list.Items.Add($item)
}
if ($ValidateOnly) { [Console]::Out.WriteLine('Chooser layout and profile colors loaded'); exit 0 }
$continue = $window.FindName('Continue')
$list.Add_SelectionChanged({ $continue.IsEnabled = $null -ne $list.SelectedItem })
$script:choice = $null
$continue.Add_Click({ $script:choice = $list.SelectedItem.Tag.id; $window.Close() })
$window.FindName('Cancel').Add_Click({ $window.Close() })
[void]$window.ShowDialog()
if ($null -ne $script:choice) { [Console]::Out.WriteLine($script:choice) }
